# ============================================================
# app.py
# PricePilot AI - Flask Backend
# ============================================================
# This is the main backend file.
# Run this with: python app.py
# Visit: http://127.0.0.1:5000
# ============================================================

from flask import Flask, jsonify, render_template, request
from flask_cors import CORS
import csv
import os
import sys

# Add the current directory to Python path so we can import our modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from modules.recommendation import (
    calculate_value_score,
    get_recommendations,
    get_best_value,
    get_trending,
    get_recommendation_confidence
)
from modules.analysis import get_full_analysis, predict_price

# ============================================================
# Initialize Flask App
# ============================================================
app = Flask(__name__)
CORS(app)  # Allow cross-origin requests (needed for frontend JS fetch calls)

# Path to our CSV database
CSV_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'products.csv')


# ============================================================
# Helper Function: Read products from CSV
# ============================================================
def load_products():
    """
    Read all products from the CSV file and return as a list of dicts.
    Each row in the CSV becomes a dictionary like:
    { 'id': '1', 'name': 'iPhone 15 Pro', 'price': '134900', ... }
    """
    products = []
    try:
        with open(CSV_FILE, 'r', encoding='utf-8') as file:
            reader = csv.DictReader(file)  # DictReader uses first row as keys
            for row in reader:
                products.append(dict(row))
    except FileNotFoundError:
        print(f"ERROR: {CSV_FILE} not found!")
    return products


def enrich_product(product):
    """
    Add calculated fields to a product dict before sending to frontend.
    This adds value_score and recommendation info.
    """
    price = float(product['price'])
    market_avg = float(product['market_average_price'])
    rating = float(product['rating'])
    performance = float(product['performance_score'])
    features = float(product['features_score'])

    # Calculate value score
    value_score = calculate_value_score(price, market_avg, rating, performance, features)
    product['value_score'] = value_score

    # Get confidence and label
    confidence, label = get_recommendation_confidence(value_score)
    product['recommendation_label'] = label
    product['recommendation_confidence'] = confidence

    # Price difference from market
    pct_diff = ((price - market_avg) / market_avg) * 100
    product['price_diff_percent'] = round(pct_diff, 1)

    # Badge logic
    if pct_diff < -5:
        product['price_badge'] = 'Great Deal'
    elif pct_diff > 5:
        product['price_badge'] = 'Overpriced'
    else:
        product['price_badge'] = 'Fair Price'

    # Best deal badge (value score > 75 and below market)
    product['is_best_deal'] = value_score > 75 and price <= market_avg

    # Trending badge (high rating + high stock)
    product['is_trending'] = float(product['rating']) >= 4.5 and int(product['stock']) >= 40

    return product


# ============================================================
# ROUTE 1: Home Page
# GET /
# ============================================================
@app.route('/')
def home():
    """Serve the main HTML page."""
    return render_template('index.html')


# ============================================================
# ROUTE 2: Get All Products
# GET /products
# GET /products?search=iphone&category=Phone
# ============================================================
@app.route('/products')
def get_products():
    """
    Return all products as JSON.
    Supports optional query parameters:
    - search: filter by product name (case-insensitive)
    - category: filter by category (Phone, Laptop, Headphones, Smartwatch)
    """
    products = load_products()

    # Get optional filter parameters from URL
    search_query = request.args.get('search', '').lower()
    category_filter = request.args.get('category', '').lower()

    # Apply filters if provided
    filtered = []
    for product in products:
        # Check search filter
        name_match = search_query in product['name'].lower() or search_query in product['brand'].lower()
        # Check category filter
        cat_match = category_filter in product['category'].lower()

        # Include product if it matches all active filters
        if (not search_query or name_match) and (not category_filter or cat_match):
            filtered.append(enrich_product(product))

    return jsonify(filtered)


# ============================================================
# ROUTE 3: Get Recommendations
# GET /recommend
# ============================================================
@app.route('/recommend')
def recommend():
    """
    Return recommended products using our recommendation logic.
    Also returns 'best value' and 'trending' products.
    """
    products = load_products()

    # Get different recommendation lists
    recommended = get_recommendations([dict(p) for p in products])
    best_value = get_best_value([dict(p) for p in products])
    trending = get_trending([dict(p) for p in products])

    # Add recommendation confidence to each product
    for product in recommended:
        confidence, label = get_recommendation_confidence(product['value_score'])
        product['recommendation_label'] = label
        product['recommendation_confidence'] = confidence

    return jsonify({
        "recommended": recommended,
        "best_value": best_value,
        "trending": trending
    })


# ============================================================
# ROUTE 4: Analyze a Specific Product
# GET /analyze/<product_id>
# ============================================================
@app.route('/analyze/<int:product_id>')
def analyze(product_id):
    """
    Return full price analysis for a specific product.
    Example: /analyze/1 → analyzes iPhone 15 Pro
    """
    products = load_products()

    # Find the product with matching ID
    product = None
    for p in products:
        if int(p['id']) == product_id:
            product = p
            break

    # Return 404 if product not found
    if not product:
        return jsonify({"error": f"Product with ID {product_id} not found"}), 404

    # Run full analysis
    analysis = get_full_analysis(product)
    return jsonify(analysis)


# ============================================================
# ROUTE 5: Predict Future Price
# GET /predict/<product_id>
# ============================================================
@app.route('/predict/<int:product_id>')
def predict(product_id):
    """
    Return simple future price prediction for a product.
    Predicts prices for next 3 months.
    """
    products = load_products()

    # Find the product
    product = None
    for p in products:
        if int(p['id']) == product_id:
            product = p
            break

    if not product:
        return jsonify({"error": f"Product with ID {product_id} not found"}), 404

    # Get price prediction
    prediction = predict_price(product, months=3)
    prediction['product_name'] = product['name']
    prediction['product_id'] = product_id

    return jsonify(prediction)


# ============================================================
# ROUTE 6: Get Stats for Homepage Counter
# GET /stats
# ============================================================
@app.route('/stats')
def stats():
    """Return some stats to display on the homepage."""
    products = load_products()
    categories = set(p['category'] for p in products)

    return jsonify({
        "total_products": len(products),
        "total_brands": len(set(p['brand'] for p in products)),
        "total_categories": len(categories),
        "avg_rating": round(sum(float(p['rating']) for p in products) / len(products), 1)
    })


# ============================================================
# Run the Flask server
# ============================================================
if __name__ == '__main__':
    print("=" * 50)
    print("  PricePilot AI - Flask Backend Starting...")
    print("  Visit: http://127.0.0.1:5000")
    print("=" * 50)
    app.run(debug=True, port=5001)
    app.run(debug=False)
