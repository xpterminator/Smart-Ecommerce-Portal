# ============================================================
# analysis.py
# PricePilot AI - Price Analysis & Prediction Logic
# ============================================================
# This module handles:
# 1. Price analysis (overpriced / underpriced)
# 2. Simple future price prediction
# ============================================================

import random


def analyze_price(product):
    """
    Analyze if a product is overpriced or underpriced compared to market.
    
    Returns a dictionary with:
    - status: 'Overpriced', 'Underpriced', or 'Fair Price'
    - percentage_diff: how much above/below market average (%)
    - recommendation: what user should do
    - price_badge: label for the badge shown on the card
    """
    price = float(product['price'])
    market_avg = float(product['market_average_price'])
    rating = float(product['rating'])

    # Calculate percentage difference from market average
    # Positive = more expensive than market, Negative = cheaper
    percentage_diff = ((price - market_avg) / market_avg) * 100
    percentage_diff = round(percentage_diff, 1)

    # Determine pricing status
    if percentage_diff > 5:
        # More than 5% above market average = Overpriced
        status = "Overpriced"
        price_badge = "🔴 Overpriced"
        
        if rating >= 4.5:
            # Even if overpriced, might be worth it due to high quality
            recommendation = f"Priced {abs(percentage_diff)}% above market. High rating justifies premium partially."
        else:
            recommendation = f"Priced {abs(percentage_diff)}% above market average. Consider waiting for a sale."

    elif percentage_diff < -5:
        # More than 5% below market average = Underpriced / Great Deal
        status = "Underpriced"
        price_badge = "🟢 Great Deal"
        recommendation = f"Priced {abs(percentage_diff)}% below market average. Excellent value — buy now!"

    else:
        # Within 5% of market average = Fair Price
        status = "Fair Price"
        price_badge = "🟡 Fair Price"
        recommendation = "Priced fairly compared to market. Good time to buy if it meets your needs."

    return {
        "status": status,
        "percentage_diff": percentage_diff,
        "recommendation": recommendation,
        "price_badge": price_badge
    }


def predict_price(product, months=3):
    """
    Simple future price prediction.
    
    This is a beginner-friendly simulation.
    Real-world prediction uses ML models, but we simulate it here.
    
    Logic:
    - Electronics generally depreciate over time
    - New product releases cause price drops
    - We simulate this with a small random downward trend
    
    Returns a list of predicted prices for the next 'months' months.
    """
    current_price = float(product['price'])
    market_avg = float(product['market_average_price'])

    predictions = []

    # Base monthly change: between -3% and +1%
    # Electronics usually go down, so we bias toward decrease
    base_change = -0.02  # -2% base monthly depreciation

    price = current_price

    for month in range(1, months + 1):
        # Add small random variation to make it look realistic
        random_variation = random.uniform(-0.015, 0.01)  # -1.5% to +1%
        monthly_change = base_change + random_variation

        # Apply the change
        price = price * (1 + monthly_change)
        price = round(price, 2)

        # Create label like "Month 1", "Month 2", etc.
        predictions.append({
            "month": f"Month {month}",
            "predicted_price": price,
            "change_from_now": round(((price - current_price) / current_price) * 100, 1)
        })

    # Summary: overall expected price after 'months' months
    final_price = predictions[-1]["predicted_price"]
    total_change = round(((final_price - current_price) / current_price) * 100, 1)

    return {
        "current_price": current_price,
        "predictions": predictions,
        "final_predicted_price": final_price,
        "total_change_percent": total_change,
        "advice": get_buy_advice(total_change, analyze_price(product)["status"])
    }


def get_buy_advice(total_change_percent, pricing_status):
    """
    Give a simple buy/wait advice based on price trend and current pricing.
    """
    if pricing_status == "Overpriced" and total_change_percent < -3:
        return "⏳ Wait — prices expected to drop. You can save more by waiting."
    elif pricing_status == "Underpriced":
        return "✅ Buy Now — already at a great price and may increase soon."
    elif total_change_percent < -5:
        return "⏳ Consider Waiting — significant price drop expected."
    elif total_change_percent > 2:
        return "✅ Buy Now — prices expected to rise. Lock in today's price."
    else:
        return "✅ Buy Now — prices are stable. No significant change expected."


def get_full_analysis(product):
    """
    Run complete analysis on a product.
    Combines price analysis + prediction into one response.
    """
    price_analysis = analyze_price(product)
    price_prediction = predict_price(product, months=3)

    return {
        "product_id": product['id'],
        "product_name": product['name'],
        "brand": product['brand'],
        "category": product['category'],
        "current_price": float(product['price']),
        "market_average_price": float(product['market_average_price']),
        "rating": float(product['rating']),
        "price_analysis": price_analysis,
        "price_prediction": price_prediction,
        "performance_score": float(product['performance_score']),
        "battery_score": float(product['battery_score']),
        "features_score": float(product['features_score'])
    }