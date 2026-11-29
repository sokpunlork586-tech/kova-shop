import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import ProductModel

router = APIRouter(prefix="/api/v1", tags=["Storefront Catalog"])

MENS_TEE_COMMON = {
    "baseName": "Men's Essential Tee",
    "familyId": "mens-essential-tee",
    "category": "Men",
    "subcategory": "Essential Tees",
    "price": 30,
    "sizes": ["S", "M", "L", "XL"],
    "imageSrc": "/src/assets/images/mens_tee_port_1795837396318.jpg",
    "description": (
        "Knitted from long-staple organic cotton and garment-washed for a lived-in drape from day one. "
        "Designed with a balanced shoulder line, resilient double-ribbed collar, and zero external branding."
    ),
    "details": [
        "100% GOTS-certified organic ring-spun cotton (220 gsm)",
        "Garment-dyed and enzyme-washed to eliminate shrinkage",
        "Tailored everyday fit with reinforced shoulder seams",
        "Custom high-recovery ribbed collar that holds its shape",
    ],
    "fabricWeight": "220 gsm Heavyweight Jersey",
    "careInstructions": "Machine wash cold with similar colors. Tumble dry low or lay flat.",
    "origin": "Cut and sewn in Porto, Portugal",
}

MENS_CREW_COMMON = {
    "baseName": "Men's Heavyweight Crewneck",
    "familyId": "mens-heavyweight-crewneck",
    "category": "Men",
    "subcategory": "Fleece & Layers",
    "price": 88,
    "sizes": ["S", "M", "L", "XL"],
    "imageSrc": "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg",
    "description": (
        "An architectural French terry pullover engineered for year-round layering. "
        "Substantially weighted yet breathable, finished with dense ribbed cuffs, collar, and waist trim."
    ),
    "details": [
        "100% combed organic cotton loopback French terry (410 gsm)",
        "Structured boxy-regular silhouette with clean set-in sleeves",
        "Pre-shrunk and garment-washed for lasting softness",
        "Double-needle coverstitching at all stress points",
    ],
    "fabricWeight": "410 gsm Organic French Terry",
    "careInstructions": "Machine wash cold gentle cycle. Reshape and dry flat.",
    "origin": "Cut and sewn in Porto, Portugal",
}

WOMENS_TEE_COMMON = {
    "baseName": "Women's Essential Boxy Tee",
    "familyId": "womens-essential-boxy-tee",
    "category": "Women",
    "subcategory": "Essential Tees",
    "price": 32,
    "sizes": ["S", "M", "L", "XL"],
    "imageSrc": "/src/assets/images/womens_tee_clay_1795837400778.jpg",
    "description": (
        "A modern relaxed silhouette with a softly dropped shoulder and clean hip-skimming hem. "
        "Woven from fine organic jersey that drapes cleanly without clinging."
    ),
    "details": [
        "100% organic ring-spun cotton jersey (210 gsm)",
        "Relaxed boxy drape with slightly cropped everyday proportion",
        "Softly bound neckline that sits flat against the collarbone",
        "Pre-washed for colorfastness and immediate comfort",
    ],
    "fabricWeight": "210 gsm Mid-Heavy Jersey",
    "careInstructions": "Machine wash cold inside out. Hang or lay flat to dry.",
    "origin": "Cut and sewn in Porto, Portugal",
}

WOMENS_CREW_COMMON = {
    "baseName": "Women's Relaxed French Terry Crew",
    "familyId": "womens-relaxed-crewneck",
    "category": "Women",
    "subcategory": "Fleece & Layers",
    "price": 86,
    "sizes": ["S", "M", "L", "XL"],
    "imageSrc": "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg",
    "description": (
        "Effortlessly proportioned organic French terry pullover with generous ease through the body "
        "and a clean ribbed hem that layers neatly over tees or shirting."
    ),
    "details": [
        "100% organic cotton loopback French terry (380 gsm)",
        "Relaxed everyday drape with refined ribbed cuffs",
        "Breathable unbrushed interior for multi-season wear",
        "Garment-dyed in small studio batches",
    ],
    "fabricWeight": "380 gsm Loopback French Terry",
    "careInstructions": "Machine wash cold gentle cycle. Dry flat.",
    "origin": "Cut and sewn in Porto, Portugal",
}

CATALOG_PRODUCTS: list[dict[str, object]] = [
    {**MENS_TEE_COMMON, "id": "men-tee-port", "slug": "mens-essential-tee-port", "name": "Men's Essential Tee (Port)", "colorName": "Port", "colorHex": "#6E2E35", "featuredRank": 1, "isNew": True},
    {**MENS_TEE_COMMON, "id": "men-tee-deep-forest", "slug": "mens-essential-tee-deep-forest", "name": "Men's Essential Tee (Deep Forest)", "colorName": "Deep Forest", "colorHex": "#253C33", "featuredRank": 2, "isNew": True, "dyeSpec": {"targetHex": "#253C33", "toneMode": "standard"}},
    {**MENS_TEE_COMMON, "id": "men-tee-bone", "slug": "mens-essential-tee-bone", "name": "Men's Essential Tee (Bone)", "colorName": "Bone", "colorHex": "#E5DFD5", "featuredRank": 3, "isNew": True, "dyeSpec": {"targetHex": "#E5DFD5", "toneMode": "light"}},
    {**MENS_TEE_COMMON, "id": "men-tee-charcoal", "slug": "mens-essential-tee-charcoal", "name": "Men's Essential Tee (Charcoal)", "colorName": "Charcoal", "colorHex": "#3B3D40", "featuredRank": 4, "dyeSpec": {"targetHex": "#3B3D40", "toneMode": "dark"}},
    {**MENS_TEE_COMMON, "id": "men-tee-washed-indigo", "slug": "mens-essential-tee-washed-indigo", "name": "Men's Essential Tee (Washed Indigo)", "colorName": "Washed Indigo", "colorHex": "#3E5266", "featuredRank": 5, "dyeSpec": {"targetHex": "#3E5266", "toneMode": "standard"}},
    {**MENS_TEE_COMMON, "id": "men-tee-black", "slug": "mens-essential-tee-black", "name": "Men's Essential Tee (Black)", "colorName": "Black", "colorHex": "#1E1F21", "featuredRank": 6, "dyeSpec": {"targetHex": "#1E1F21", "toneMode": "dark"}},
    {**MENS_TEE_COMMON, "id": "men-tee-heather-gray", "slug": "mens-essential-tee-heather-gray", "name": "Men's Essential Tee (Heather Gray)", "colorName": "Heather Gray", "colorHex": "#A7A9AC", "featuredRank": 7, "dyeSpec": {"targetHex": "#A7A9AC", "toneMode": "heather"}},
    {**MENS_TEE_COMMON, "id": "men-tee-olive", "slug": "mens-essential-tee-olive", "name": "Men's Essential Tee (Olive)", "colorName": "Olive", "colorHex": "#565C43", "featuredRank": 8, "salePrice": 24, "dyeSpec": {"targetHex": "#565C43", "toneMode": "standard"}},
    {**MENS_CREW_COMMON, "id": "men-crew-deep-forest", "slug": "mens-heavyweight-crewneck-deep-forest", "name": "Men's Heavyweight Crewneck (Deep Forest)", "colorName": "Deep Forest", "colorHex": "#2B4238", "featuredRank": 9, "isNew": True},
    {**MENS_CREW_COMMON, "id": "men-crew-charcoal", "slug": "mens-heavyweight-crewneck-charcoal", "name": "Men's Heavyweight Crewneck (Charcoal)", "colorName": "Charcoal", "colorHex": "#383A3E", "featuredRank": 10, "dyeSpec": {"targetHex": "#383A3E", "toneMode": "dark"}},
    {**MENS_CREW_COMMON, "id": "men-crew-bone", "slug": "mens-heavyweight-crewneck-bone", "name": "Men's Heavyweight Crewneck (Bone)", "colorName": "Bone", "colorHex": "#E4DDD2", "featuredRank": 11, "salePrice": 74, "dyeSpec": {"targetHex": "#E4DDD2", "toneMode": "light"}},
    {**MENS_CREW_COMMON, "id": "men-crew-washed-indigo", "slug": "mens-heavyweight-crewneck-washed-indigo", "name": "Men's Heavyweight Crewneck (Washed Indigo)", "colorName": "Washed Indigo", "colorHex": "#3B4E63", "featuredRank": 12, "dyeSpec": {"targetHex": "#3B4E63", "toneMode": "standard"}},
    {**WOMENS_TEE_COMMON, "id": "women-tee-clay", "slug": "womens-essential-boxy-tee-clay", "name": "Women's Essential Boxy Tee (Clay)", "colorName": "Clay", "colorHex": "#B26E60", "featuredRank": 1, "isNew": True},
    {**WOMENS_TEE_COMMON, "id": "women-tee-bone", "slug": "womens-essential-boxy-tee-bone", "name": "Women's Essential Boxy Tee (Bone)", "colorName": "Bone", "colorHex": "#E7E1D8", "featuredRank": 2, "isNew": True, "dyeSpec": {"targetHex": "#E7E1D8", "toneMode": "light"}},
    {**WOMENS_TEE_COMMON, "id": "women-tee-deep-forest", "slug": "womens-essential-boxy-tee-deep-forest", "name": "Women's Essential Boxy Tee (Deep Forest)", "colorName": "Deep Forest", "colorHex": "#283F36", "featuredRank": 3, "dyeSpec": {"targetHex": "#283F36", "toneMode": "standard"}},
    {**WOMENS_TEE_COMMON, "id": "women-tee-black", "slug": "womens-essential-boxy-tee-black", "name": "Women's Essential Boxy Tee (Black)", "colorName": "Black", "colorHex": "#202124", "featuredRank": 4, "dyeSpec": {"targetHex": "#202124", "toneMode": "dark"}},
    {**WOMENS_TEE_COMMON, "id": "women-tee-heather-gray", "slug": "womens-essential-boxy-tee-heather-gray", "name": "Women's Essential Boxy Tee (Heather Gray)", "colorName": "Heather Gray", "colorHex": "#AAADB0", "featuredRank": 5, "dyeSpec": {"targetHex": "#AAADB0", "toneMode": "heather"}},
    {**WOMENS_TEE_COMMON, "id": "women-tee-washed-indigo", "slug": "womens-essential-boxy-tee-washed-indigo", "name": "Women's Essential Boxy Tee (Washed Indigo)", "colorName": "Washed Indigo", "colorHex": "#43586D", "featuredRank": 6, "salePrice": 26, "dyeSpec": {"targetHex": "#43586D", "toneMode": "standard"}},
    {**WOMENS_CREW_COMMON, "id": "women-crew-olive", "slug": "womens-relaxed-crew-olive", "name": "Women's Relaxed French Terry Crew (Olive)", "colorName": "Olive", "colorHex": "#5A6147", "featuredRank": 7, "isNew": True, "dyeSpec": {"targetHex": "#5A6147", "toneMode": "standard"}},
    {**WOMENS_CREW_COMMON, "id": "women-crew-charcoal", "slug": "womens-relaxed-crew-charcoal", "name": "Women's Relaxed French Terry Crew (Charcoal)", "colorName": "Charcoal", "colorHex": "#3C3E42", "featuredRank": 8, "dyeSpec": {"targetHex": "#3C3E42", "toneMode": "dark"}},
    {
        "id": "object-walnut-desk-set",
        "slug": "walnut-desk-tray-stoneware-set",
        "name": "Walnut Desk Tray & Stoneware Set",
        "baseName": "Walnut Desk Tray & Stoneware Set",
        "familyId": "object-desk-set",
        "category": "Objects",
        "subcategory": "Workspace",
        "colorName": "American Walnut",
        "colorHex": "#6F4E37",
        "price": 124,
        "isNew": True,
        "featuredRank": 1,
        "imageSrc": "/src/assets/images/object_walnut_desk_set_1795837401104.jpg",
        "sizes": ["One Size"],
        "description": "A calm desktop anchor pairing a hand-joined solid American walnut organizer with a wheel-thrown 11oz matte stoneware vessel.",
        "details": [
            "FSC-certified solid American black walnut with spline corner joints",
            "Hand-rubbed natural tung oil finish that ages gracefully",
            "Includes 11oz matte speckled stoneware mug (dishwasher safe)",
            "Cork-lined underside protects desk surfaces from scratches",
        ],
        "fabricWeight": "Solid Walnut & Stoneware Clay",
        "careInstructions": "Wipe wood with a dry lint-free cloth. Stoneware mug is dishwasher and microwave safe.",
        "origin": "Crafted in Lancaster, Pennsylvania",
    },
    {
        "id": "object-canvas-tote-khaki",
        "slug": "waxed-canvas-everyday-tote-field-khaki",
        "name": "Waxed Canvas Everyday Tote (Field Khaki)",
        "baseName": "Waxed Canvas Everyday Tote",
        "familyId": "object-canvas-tote",
        "category": "Objects",
        "subcategory": "Carry",
        "colorName": "Field Khaki",
        "colorHex": "#9C8465",
        "price": 98,
        "isNew": True,
        "featuredRank": 2,
        "imageSrc": "/src/assets/images/object_canvas_tote_1795837402121.jpg",
        "sizes": ["One Size"],
        "description": "Constructed from 18oz dry-waxed cotton duck canvas and anchored with thick vegetable-tanned bridle leather handles.",
        "details": [
            "18oz water-resistant Scottish waxed cotton canvas",
            "Full-grain vegetable-tanned leather handles with solid brass rivets",
            "Interior suspended pocket for notebook, keys, and phone",
            'Dimensions: 15.5" W × 13.5" H × 5.5" D',
        ],
        "fabricWeight": "18oz Dry-Waxed Cotton Canvas",
        "careInstructions": "Spot clean with cold water and a soft brush. Re-wax annually if desired.",
        "origin": "Sewn in Portland, Oregon",
    },
    {
        "id": "object-canvas-tote-charcoal",
        "slug": "waxed-canvas-everyday-tote-charcoal",
        "name": "Waxed Canvas Everyday Tote (Charcoal)",
        "baseName": "Waxed Canvas Everyday Tote",
        "familyId": "object-canvas-tote",
        "category": "Objects",
        "subcategory": "Carry",
        "colorName": "Charcoal",
        "colorHex": "#3B3D40",
        "price": 98,
        "featuredRank": 3,
        "imageSrc": "/src/assets/images/object_canvas_tote_1795837402121.jpg",
        "dyeSpec": {"targetHex": "#3F4246", "toneMode": "dark"},
        "sizes": ["One Size"],
        "description": "Our architectural 18oz waxed canvas tote finished in deep charcoal slate.",
        "details": [
            "18oz water-resistant waxed cotton duck canvas in Charcoal",
            "Solid brass hardware and bar-tacked stress reinforcements",
            "Structured self-standing box gusset base",
            'Dimensions: 15.5" W × 13.5" H × 5.5" D',
        ],
        "fabricWeight": "18oz Dry-Waxed Cotton Canvas",
        "careInstructions": "Spot clean with cold water and a soft brush. Do not machine wash.",
        "origin": "Sewn in Portland, Oregon",
    },
    {
        "id": "object-canvas-tote-olive",
        "slug": "waxed-canvas-everyday-tote-olive-drab",
        "name": "Waxed Canvas Everyday Tote (Olive Drab)",
        "baseName": "Waxed Canvas Everyday Tote",
        "familyId": "object-canvas-tote",
        "category": "Objects",
        "subcategory": "Carry",
        "colorName": "Olive Drab",
        "colorHex": "#525942",
        "price": 98,
        "salePrice": 84,
        "featuredRank": 4,
        "imageSrc": "/src/assets/images/object_canvas_tote_1795837402121.jpg",
        "dyeSpec": {"targetHex": "#525942", "toneMode": "standard"},
        "sizes": ["One Size"],
        "description": "A utilitarian olive-drab edition of our flagship everyday carry tote.",
        "details": [
            "18oz water-resistant waxed cotton duck canvas in Olive Drab",
            "Reinforced double-layer bottom panel for daily durability",
            "Interior brass key clip and flat document pocket",
            'Dimensions: 15.5" W × 13.5" H × 5.5" D',
        ],
        "fabricWeight": "18oz Dry-Waxed Cotton Canvas",
        "careInstructions": "Spot clean with cold water and a soft brush. Air dry away from direct heat.",
        "origin": "Sewn in Portland, Oregon",
    },
]


def _effective_price(item: dict[str, object]) -> float:
    return float(item.get("salePrice") or item["price"])  # type: ignore[arg-type]


@router.get("/products")
def list_storefront_products(
    category: str = Query(default=""),
    q: str = Query(default=""),
    sort: str = Query(default="featured"),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    stock_by_id = {row.id: row.stock for row in db.query(ProductModel).all()}

    items = [
        {**prod, "inStock": stock_by_id.get(str(prod["id"]), 25) > 0}
        for prod in CATALOG_PRODUCTS
    ]

    if category and category != "All":
        items = [p for p in items if p["category"] == category]

    query = q.strip().lower()
    if query:
        items = [
            p
            for p in items
            if query in str(p["name"]).lower()
            or query in str(p["colorName"]).lower()
            or query in str(p["category"]).lower()
            or query in str(p["subcategory"]).lower()
            or query in str(p["description"]).lower()
        ]

    if sort == "price-asc":
        items.sort(key=_effective_price)
    elif sort == "price-desc":
        items.sort(key=_effective_price, reverse=True)
    elif sort == "newest":
        items.sort(key=lambda p: (not bool(p.get("isNew")), int(p["featuredRank"])))  # type: ignore[arg-type]
    else:
        items.sort(key=lambda p: int(p["featuredRank"]))  # type: ignore[arg-type]

    return items


@router.get("/products/{slug}")
def get_storefront_product(slug: str, db: Session = Depends(get_db)) -> dict[str, object]:
    for prod in CATALOG_PRODUCTS:
        if prod["slug"] == slug or prod["id"] == slug:
            db_prod = db.get(ProductModel, str(prod["id"]))
            return {**prod, "inStock": (db_prod.stock > 0) if db_prod else True}
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")


class ContactPayload(BaseModel):
    name: str
    email: str
    subject: str
    message: str


@router.post("/contact")
def submit_contact(_: ContactPayload) -> dict[str, object]:
    return {"ok": True, "ticketId": f"MSG-{uuid.uuid4().int % 900000 + 100000}"}
