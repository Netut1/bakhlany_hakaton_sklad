"""Чистые бизнес-правила ячеек и товаров (без БД и FastAPI).

Зеркало клиентских правил src/features/{warehouse,catalog}/rules.ts: сервер остаётся главным,
клиент использует те же правила только для мгновенной подсказки в формах.
"""
import re
from app.services.barcodes import ean13_check_digit, is_valid_ean13

CELL_TYPES = ('PICK_FACE', 'STORAGE')
LIMITS = {'aisle': 99, 'rack': 999, 'level': 20, 'capacity': 1_000_000, 'batch': 100}
SKU_RE = re.compile(r'^SKU-\d{4}$')
ACTIVE_TASK_STATUSES = ('planned', 'waiting', 'in_progress')

# кириллические двойники латинских букв: в тексте кейса адрес написан как «А-1-1»
_HOMOGLYPHS = str.maketrans('АВСЕНКМОРТХ', 'ABCEHKMOPTX')


class RuleError(Exception):
    """Нарушено бизнес-правило. Роутеры превращают её в {ok: false, error}."""


def normalize_zone(raw) -> str:
    return str(raw or '').strip().upper().translate(_HOMOGLYPHS)


def cell_id(zone: str, aisle: int, rack: int) -> str:
    return f'{zone}-{aisle}-{rack}'


def _int(value, name: str, lo: int, hi: int) -> int:
    """Строгое целое: bool, дроби и строки с мусором отклоняются."""
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise RuleError(f'{name}: целое число от {lo} до {hi}')
    try:
        f = float(value)
    except ValueError:
        raise RuleError(f'{name}: целое число от {lo} до {hi}')
    if not f.is_integer() or not (lo <= f <= hi):
        raise RuleError(f'{name}: целое число от {lo} до {hi}')
    return int(f)


def validate_cell(data: dict) -> dict:
    zone = normalize_zone(data.get('zone'))
    if not re.fullmatch(r'[A-Z]', zone):
        raise RuleError('Зона: одна латинская буква A–Z')
    aisle = _int(data.get('aisle'), 'Проход', 1, LIMITS['aisle'])
    rack = _int(data.get('rack'), 'Стеллаж', 1, LIMITS['rack'])
    level = _int(data.get('level', 1) if data.get('level') is not None else 1, 'Уровень', 1, LIMITS['level'])
    capacity = _int(data.get('capacity'), 'Вместимость', 1, LIMITS['capacity'])
    ctype = data.get('type')
    if ctype not in CELL_TYPES:
        raise RuleError('Тип: зона отбора или хранение')
    return {'id': cell_id(zone, aisle, rack), 'zone': zone, 'aisle': aisle, 'rack': rack, 'level': level, 'capacity': capacity, 'type': ctype}


def validate_cell_patch(data: dict, used: int) -> dict:
    out = {}
    if data.get('capacity') is not None:
        cap = _int(data['capacity'], 'Вместимость', 1, LIMITS['capacity'])
        if cap < used:
            raise RuleError(f'Вместимость не может быть меньше текущего остатка ({used} шт.)')
        out['capacity'] = cap
    if data.get('type') is not None:
        if data['type'] not in CELL_TYPES:
            raise RuleError('Тип: зона отбора или хранение')
        out['type'] = data['type']
    if data.get('level') is not None:
        out['level'] = _int(data['level'], 'Уровень', 1, LIMITS['level'])
    return out


def plan_batch(data: dict, existing_ids) -> dict:
    """Какие ячейки создаст пакет «стеллажи с … по …», а какие уже есть и будут пропущены."""
    zone = normalize_zone(data.get('zone'))
    if not re.fullmatch(r'[A-Z]', zone):
        raise RuleError('Зона: одна латинская буква A–Z')
    aisle = _int(data.get('aisle'), 'Проход', 1, LIMITS['aisle'])
    r_from = _int(data.get('rackFrom'), 'Стеллаж «с»', 1, LIMITS['rack'])
    r_to = _int(data.get('rackTo'), 'Стеллаж «по»', 1, LIMITS['rack'])
    if r_to < r_from:
        raise RuleError('Конец диапазона меньше начала')
    if r_to - r_from + 1 > LIMITS['batch']:
        raise RuleError(f"За раз не больше {LIMITS['batch']} ячеек")
    base = validate_cell({**data, 'zone': zone, 'aisle': aisle, 'rack': r_from})
    have = set(existing_ids)
    create, skipped = [], []
    for r in range(r_from, r_to + 1):
        (skipped if cell_id(zone, aisle, r) in have else create).append(r)
    return {'zone': zone, 'aisle': aisle, 'level': base['level'], 'capacity': base['capacity'], 'type': base['type'],
            'create': [cell_id(zone, aisle, r) for r in create], 'create_racks': create, 'skipped': [cell_id(zone, aisle, r) for r in skipped]}


# ---------- товары ----------
def next_product_id(ids) -> str:
    nums = [int(i[1:]) for i in ids if re.fullmatch(r'P\d{4}', i)]
    return f'P{(max(nums) if nums else 0) + 1:04d}'


def auto_barcode(product_id: str) -> str:
    first12 = '2' + str(int(product_id[1:])).zfill(11)
    return first12 + ean13_check_digit(first12)


def validate_product(data: dict, others: list[dict], editing: dict | None = None, new_id: str | None = None) -> dict:
    """others — остальные товары [{'sku','barcode'}], editing — редактируемый {'barcode', ...}."""
    sku = str(data.get('sku') or '').strip().upper()
    if not SKU_RE.match(sku):
        raise RuleError('SKU в формате SKU-0000')
    if any(o['sku'].upper() == sku for o in others):
        raise RuleError(f'SKU {sku} уже занят')
    name = ' '.join(str(data.get('name') or '').split())
    if not name:
        raise RuleError('Укажите наименование')
    if len(name) > 128:
        raise RuleError('Наименование не длиннее 128 символов')
    category = str(data.get('category') or '').strip()
    if not category:
        raise RuleError('Укажите категорию')
    if len(category) > 64:
        raise RuleError('Категория не длиннее 64 символов')
    unit = str(data.get('unit') or '').strip()
    if not unit:
        raise RuleError('Укажите единицу измерения')
    if len(unit) > 16:
        raise RuleError('Единица не длиннее 16 символов')

    barcode = ''.join(str(data.get('barcode') or '').split())
    if not barcode:
        if editing:
            barcode = editing['barcode']
        elif new_id:
            barcode = auto_barcode(new_id)
        else:
            raise RuleError('Укажите штрихкод')
    elif editing and barcode == editing['barcode']:
        pass  # не менялся: в датасете у части товаров контрольная цифра не сходится
    elif not barcode.isdigit() or len(barcode) not in (12, 13):
        raise RuleError('Штрихкод: 12 цифр (контрольная добавится сама) или 13 цифр')
    elif len(barcode) == 12:
        barcode = barcode + ean13_check_digit(barcode)
    elif not is_valid_ean13(barcode):
        raise RuleError(f'Неверная контрольная цифра: для этого кода должна быть {ean13_check_digit(barcode[:12])}')
    if any(o['barcode'] == barcode for o in others):
        raise RuleError(f'Штрихкод {barcode} уже у другого товара')
    return {'sku': sku, 'name': name, 'category': category, 'unit': unit, 'barcode': barcode}
