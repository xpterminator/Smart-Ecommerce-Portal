# ============================================================
# recommendation.py
# PricePilot AI - Product Recommendation Logic
# ============================================================
# This module handles all recommendation-related logic.
# It uses simple, beginner-friendly scoring formulas.
# ============================================================

def calculate_value_score(price, market_avg, rating, performance_score, features_score):
    """
    Calculate a value-for-money score (0-100) for a product.
    
    Logic:
    - If price < market average → product is cheaper than average (good deal!)
    - Higher rating = higher score
    - Average of performance + features adds to overall value
    """
    # Price ratio: how much cheaper/expensive than market avg
    # e.g., 0.9 means 10% cheaper (good), 1.1 means 10% more expensive (bad)
    if market_avg == 0:
        price_ratio = 1.0
    else:
        price_ratio = price / market_avg

    # Price score: below market = high score, above = low score
    # Scale: if ratio is 0.8 (20% cheaper), price_score = 100
    # if ratio is 1.2 (20% more expensive), price_score = 0
    price_score = max(0, min(100, (1 - (price_ratio - 0.8)) * 100))

    # Rating score: convert 5-star rating to 0-100 scale
    rating_score = (rating / 5.0) * 100

    # Feature average: average of performance and features
    feature_avg = (performance_score + features_score) / 2

    # Final value score: weighted average
    # Price matters most (40%), then features (35%), then rating (25%)
    value_score = (price_score * 0.40) + (feature_avg * 0.35) + (rating_score * 0.25)

    # Round to 1 decimal place
    return round(value_score, 1)


def get_recommendations(products):
    """
    Return a list of recommended products.
    
    A product is recommended if:
    - Rating is above 4.4
    - Price is below or equal to market average
    
    Returns top 6 products sorted by value score.
    """
    recommended = []

    for product in products:
        price = float(product['price'])
        market_avg = float(product['market_average_price'])
        rating = float(product['rating'])
        performance = float(product['performance_score'])
        features = float(product['features_score'])
        battery = float(product['battery_score'])

        # Calculate value score for this product
        value_score = calculate_value_score(price, market_avg, rating, performance, features)

        # Store the value score in the product dict
        product['value_score'] = value_score

        # Recommendation criteria: good rating + good price
        if rating >= 4.4 and price <= market_avg:
            product['recommended'] = True
            recommended.append(product)

    # Sort recommended products by value score (highest first)
    recommended.sort(key=lambda x: x['value_score'], reverse=True)

    # Return top 6
    return recommended[:6]


def get_best_value(products):
    """
    Return the top 4 products with the highest value scores.
    These are the 'Best Value' picks regardless of recommendation status.
    """
    # Calculate value score for all products
    for product in products:
        price = float(product['price'])
        market_avg = float(product['market_average_price'])
        rating = float(product['rating'])
        performance = float(product['performance_score'])
        features = float(product['features_score'])

        value_score = calculate_value_score(price, market_avg, rating, performance, features)
        product['value_score'] = value_score

    # Sort all products by value score
    sorted_products = sorted(products, key=lambda x: x['value_score'], reverse=True)

    return sorted_products[:4]


def get_trending(products):
    """
    Return 'trending' products.
    Logic: Products with high ratings AND high stock (popular + in-demand)
    """
    trending = []

    for product in products:
        rating = float(product['rating'])
        stock = int(product['stock'])

        # Trending = highly rated AND well stocked (popular)
        if rating >= 4.5 and stock >= 40:
            trending.append(product)

    # Sort by rating descending
    trending.sort(key=lambda x: float(x['rating']), reverse=True)

    return trending[:4]


def get_recommendation_confidence(value_score):
    """
    Convert a value score into a confidence percentage and label.
    
    This simulates an AI confidence score.
    """
    if value_score >= 80:
        return value_score, "Highly Recommended"
    elif value_score >= 65:
        return value_score, "Recommended"
    elif value_score >= 50:
        return value_score, "Consider Alternatives"
    else:
        return value_score, "Not Recommended"