# OAN at Key Spot — Client Onboarding

One page for new clients of Owners Advocate Network at Key Spot App & Event Center. It is static HTML, CSS, and JavaScript. There is no build step.

People enter contact details once, pick only the sections they need, then sign. A draft stays in the browser until they submit it to OAN through Formspree or open it in their email app.

## Sections

- New client services (onboarding sheet)
- Project master agreement and site bid / quote
- Property and asset match
- FSBO pre-listing, with a net-proceeds estimate
- Ohio CS Promise 2026–2027 student application
- Care navigation and partner inquiry
- Email updates registration
- Formspree submission of onboarding packets and Owner Advocate chat responses

## Configure Formspree

1. Create a Formspree form and set its notification recipient to `ownersadvocate20@gmail.com`.
2. Replace `REPLACE_WITH_FORM_ID` in the `formspree-endpoint` meta tag in `index.html` with the form ID from your Formspree URL.
3. Submit a test email registration, then submit onboarding and chat-response tests. Try **“How do I start a home-based business?”** and **“How do I sell my business as I plan for retirement?”** Form submissions are labeled `email_registration`, `client_onboarding`, and `owner_advocate_response`.
4. In Formspree, confirm the notifications contain the submitted details and response text. The chat's **Send copy to OAN** action sends the user's question and the agent response to the configured Formspree inbox.

The onboarding packet includes contact information and the drawn signature image when present. Do not enter health information, Social Security numbers, or payment card numbers. Formspree's notification and retention settings are controlled in its dashboard.

## Publish on GitHub Pages

1. Merge this branch into `main`.
2. Open the repository **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose branch `main` and folder `/ (root)`, then save.

GitHub serves `index.html` from the site root. `.nojekyll` is included so Pages does not run Jekyll.

## Privacy

Do not enter health information, Social Security numbers, or payment card numbers. Use **Reset draft** to clear the saved copy on that device. The email registration form submits only after the visitor checks the email-updates consent box.

## Contact

Denise Hernandez, Lead PMP, REALTOR®  
Owners Agency LTD DBA OAN at Key Spot App and Event Center  
10088 Springfield Pike, Ste 100, Cincinnati, OH 45215  
(513) 268-6965 · ownersadvocate20@gmail.com  
Ohio Real Estate Salesperson SAL.2026004798 via Plum Tree Realty, LLC (REC.2011001311)
