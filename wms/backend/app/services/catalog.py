from app.models import Product, Location, Stock

def product_by_code(db, code: str):
    code = (code or '').strip().replace(' ', '')
    return db.query(Product).filter((Product.barcode == code) | (Product.sku == code) | (Product.id == code)).first()

def location_contents(db, location_id: str):
    rows = db.query(Stock, Product).join(Product, Product.id == Stock.product_id).filter(Stock.location_id == location_id, Stock.qty > 0).all()
    return [{'productId': p.id, 'sku': p.sku, 'name': p.name, 'qty': s.qty, 'lot': s.lot} for s, p in rows]

def location_used(db, location_id: str):
    return sum(r[0] for r in db.query(Stock.qty).filter(Stock.location_id == location_id).all())
