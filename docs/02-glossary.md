# Glossary

Terms used with a specific meaning throughout the documentation and the code.

| Term | Meaning |
|---|---|
| **Index** | The daily score, 0–100. Half calorie adherence, half food quality. One per user per day. |
| **Slot** | One of `breakfast`, `lunch`, `dinner`, `snack`. A meal is logged into a slot. Multiple entries per slot are allowed. |
| **Entry** | One saved log: a slot, a date, the original text, the LLM response, and its resolved items. |
| **Entry item** | One food within an entry, with a resolved quantity and macros. |
| **Food** | A row in the local nutrition cache: per-100g macros and a NOVA group for one named food. |
| **Resolution** | Turning an extracted item into concrete numbers by looking it up: local cache, then Open Food Facts, then USDA, then an LLM estimate. |
| **Maintenance calories** | The estimated daily energy for weight stability, from Mifflin–St Jeor × an activity factor. A reference, not a target. |
| **Calorie component** | The half of the index from how close the day's total is to maintenance. |
| **Quality component** | The half of the index from food quality: NOVA processing (70%) and variety (30%). |
| **NOVA group** | A 1–4 processing classification: 1 unprocessed, 2 culinary ingredients, 3 processed, 4 ultra-processed. |
| **NOVA subscore** | The calorie-weighted average of item NOVA groups for a day, mapped to 0–100. |
| **Variety subscore** | A 0–100 score from distinct foods and distinct food groups over the trailing 14 days. |
| **nova_confidence** | The share of a day's calories whose NOVA group came from a database rather than the LLM. |
| **Complete day** | A day with entries in at least two slots and a total of at least 50% of maintenance. Only complete days count towards averages and trends. |
| **Food group** | One of `vegetables`, `fruit`, `grains`, `legumes`, `dairy`, `meat`, `fish`, `nuts_seeds`, `fats`, `other`. Used by the variety subscore. |
| **Household** | A group of accounts belonging to people who live together. One person creates it and invites the others. A person belongs to one household at a time. |
| **Household owner** | The member who created the household. The only member who can invite or remove others. If they leave, ownership passes to the oldest remaining member. |
| **Household member** | An account that has joined a household. Sees other members' names and their recent meals as suggestions — nothing else about them. |
| **Household suggestion** | A meal recently logged by another household member, offered in the add-entry screen with who logged it and when. Tapping it pre-fills the confirmation screen; on save it becomes the viewer's own independent entry. No accept/decline — an unused suggestion is simply ignored. |
| **assumed quantity** | A portion the LLM inferred because the user did not state one. Flagged in the UI. |
| **estimated item** | An item whose macros came from the LLM because no database match was found. Flagged in the UI and counted in day-level data quality. |
