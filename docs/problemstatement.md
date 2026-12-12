# Problem Statement — UC Clarity

**Product:** UC Clarity (Customer-Side Companion Prototype for Urban Company)  
**Target Segment:** Settled urban households in India (`Bengaluru`, `Kolkata`, `Gurugram`)  
**Primary Objective:** Lift **90-day repeat bookings** across home maintenance, cleaning, beauty/grooming, handyman repairs, painting/waterproofing, and Native smart products without using discounts, coupons, or operational changes.

---

## 1. Background & Context

Urban Company has high first-time booking satisfaction among settled urban households. However, many households that experience a smooth initial service (such as an AC Foam-Jet service or a Kitchen Deep Clean) fail to rebook through the app within the following **90 days**. Instead, they either delay maintenance, turn to unverified neighborhood vendors for follow-ups, or forget the platform until an emergency breakdown happens.

---

## 2. Core Customer-Side Frictions

### Friction 1: Pre-Booking Hesitation, Package Ambiguity & Quote Comparison
- **What happens today:** Customers browse service listings, compare Urban Company prices against lower verbal quotes from local vendors (e.g., *"Local technician quoted ₹500 for AC service"*), and hesitate over what is actually included, what 18% GST adds to the final bill, and whether unexpected spare-part costs will arise.
- **Additional gap:** Customers who know they have an issue (e.g., warm AC airflow or kitchen grease) often do not know which specific package fits—leading to decision paralysis or fear of overbooking.

### Friction 2: On-Site Diagnostic Skepticism & Mid-Job Extra Quotes
- **What happens today:** Once a booking starts and the professional inspects the appliance, wall, or plumbing line, unexpected findings can arise (e.g., AC refrigerant loss, a failed capacitor, or a corroded concealed pipe requiring full pipeline replacement). When the customer hears about extra work mid-visit, they lack context to judge:
  1. **What is actually happening** in plain language.
  2. **Can it wait, or does it need attention now?**
  3. **Is the price fair** compared to Urban Company's standard rate card and local market averages in their city?
  4. **What physical proof** (e.g., PSI pressure gauge reading, soap-bubble leak test, exposed pipe leak) should be verified before approving.
- **Resulting impact:** Even when the recommendation is legitimate, distrust during mid-job surprises damages long-term confidence and suppresses repeat bookings.

### Friction 3: Post-Service Dead Zone (Days 45–60) & Pushy Upkeep Fatigue
- **What happens today:** After service completion and payment, the app offers little beyond a star rating prompt and generic promotional banners. Customers receive no tailored guidance on how their home systems are holding up or simple DIY maintenance to extend service life.
- **AI trust pitfall:** If an assistant pushes a new booking when a kitchen or appliance is still clean and healthy, customers immediately view it as an upsell bot rather than a trusted home-care advisor.

---

## 3. Hard Constraints & Non-Negotiables

1. **Zero Friction for Fast Bookers:** Users who already know what they want must browse, add to cart, choose a professional/slot, and check out with zero pop-ups, interstitials, or mandatory AI steps.
2. **No Discounts or Ops Changes:** No promotional coupons, cashback, memberships, or alterations to technician pay/dispatch rules.
3. **Objective Comparisons Only:** Never refer customers to local vendors; compare strictly on factual equipment, rate-card caps, GST transparency, and warranty coverage.
4. **Zero Hallucinated Pricing:** Every base price, 18% GST calculation, city local-vendor average, and rate-card range must be computed deterministically from a structured knowledge base—never invented by an LLM.
5. **Honest, Non-Pushy Guidance:** General questions, clean photos/videos, and healthy post-service check-ins must never push a booking CTA; recommendations appear only when the customer confirms an actual need.
6. **Inclusive Indian Accessibility:** Voice interactions must work seamlessly across languages spoken in India (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Hinglish, and English-IN).

---

## 4. Problem Hypothesis

> **If** Urban Company gives settled households (1) an honest conversational pre-book assistant with exact all-in GST breakdowns, (2) real-time mid-job visual clarity showing urgency, city rate comparisons, and physical proof checklists, and (3) non-pushy day-45/60 upkeep check-ins grounded in their past booking history and actual visual evidence, **then** customer trust rises across the entire service lifecycle—increasing voluntary **90-day repeat bookings** without discounting.
