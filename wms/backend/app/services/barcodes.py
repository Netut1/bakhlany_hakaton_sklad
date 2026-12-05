def ean13_check_digit(first12: str) -> str:
    digits = [int(x) for x in first12]
    total = sum(digits[::2]) + 3 * sum(digits[1::2])
    return str((10 - total % 10) % 10)

def canonicalize_ean13(value: str) -> str:
    value = ''.join(ch for ch in str(value) if ch.isdigit())
    if len(value) != 13:
        return value
    return value[:12] + ean13_check_digit(value[:12])

def is_valid_ean13(value: str) -> bool:
    return len(value) == 13 and value.isdigit() and canonicalize_ean13(value) == value
