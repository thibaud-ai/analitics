# Formules métier (conventions BuildTracker)

Toutes les fonctions correspondantes sont dans `src/lib/calculations/`. Les montants sont en **euros** ; les pourcentages en **0–100** pour l’UI.

## Budget par ligne ouvrage (feuille)

- **Tableau** : colonne **« Budget total € »** — saisie en **€** sur les **lignes feuille** (agrégats parent = somme des enfants, lecture seule).
- **Stockage** : `totalBudgetEuro` ; `budgetShareOfMarketPercent` = part du total marché chantier dérivée des € (`(ligne € / totalMarché) × 100` lors de la saisie), pour rester cohérent avec les mises à jour marché côté serveur.

## Prévisionnel mensuel (tableau)

- **Saisie** (feuilles ouvrage) : **Prév. %** (0–100) ; le **Prév. €** est **affiché seulement** (dérivé : `(Prév. % / 100) × budget ligne`).
- **Stockage** : `forecastCompletionPercent` (0–100) ; les € affichés suivent `plannedBudgetEuro` = `(forecastCompletionPercent / 100) × totalBudgetLineEuro`.

## Pieds « Avant / Après amortissement » (par mois)

- **Avant amortissement** : somme des Prév. € de **tous les ouvrages** du mois (feuilles + sous-ouvrages avec uniquement des lignes facturation en dessous) ; **tout le chantier** est pris en compte, pas seulement les lignes visibles si un nœud est replié. Hors ligne avance, hors info facturation, hors placeholders.
- **Après amortissement** : somme sur **tous** les sous-ouvrages (comme l’avant). Sans bloc facturation sous le sous-ouvrage : si **`acompteStEuro` &gt; 0** sur la feuille pour ce mois, on compte l’**acompte**, sinon le prévisionnel ouvrage. **Si** le sous-ouvrage a **acompte** + **« A facturer après acompte »** : uniquement la **Prév. €** de la ligne **« A facturer après acompte »** (pas la ligne Acompte, pas le prév. agrégé du parent) ; les autres sous-ouvrages contribuent avec leur prév. € habituel.

## Par ligne et par mois

| Grandeur | Type | Formule |
|----------|------|---------|
| `plannedBudgetEuro` | Calculé | `(forecastCompletionPercent / 100) * totalBudgetLineEuro` |
| `actualSupplierCostEuro` | Importé | API / saisie exceptionnelle |
| `actualClientInvoicedExVatEuro` | Importé | API |
| `billingVarianceEuro` (tableau) | Calculé | `plannedBudgetEuro - actualClientInvoicedExVatEuro` (échelonnement facturation vs prévision de charge) |
| `costVarianceEuro` (analytique) | Calculé | `plannedBudgetEuro - actualSupplierCostEuro` (pilotage fournisseur) |
| `advanceAmortizationEuro` | Importé / réparti | Charge d’amortissement d’acompte sur la période (MVP : import ou répartition serveur) |

## Cumuls sur une ligne (jusqu’au mois *m* inclus)

- `cumulativeSupplierCostEuro(m) = Σ actualSupplierCostEuro[0..m]`
- `cumulativeClientInvoicedExVatEuro(m) = Σ actualClientInvoicedExVatEuro[0..m]`

## Reste à facturer (ligne, au mois *m*)

**MVP** : `remainingToInvoiceLineEuro(m) = max(0, totalBudgetLineEuro - cumulativeClientInvoicedExVatEuro(m))`

> Variante contrat : baser le plafond sur `totalBillableExVatEuro` réparti par ligne — à brancher quand les règles seront figées.

## Acompte — solde restant (projet)

- `advanceBalanceEuro(month)` : solde après amortissements cumulés jusqu’à ce mois (non négatif).
- Affichage **« solde à amortir »** en colonne : amortissement du mois ou solde fin de mois selon la maquette — le code expose les deux pour l’UI.

## Lignes « information de facturation » (affichage `BILLING_INFO`)

- En base : `kind: CHILD` et `code` réservé parmi `__BILLING_INFO__` (ancien, une seule ligne), `__BILLING_INFO_ACOMPTE_PCT__` (« Acompte 15 % »), `__BILLING_INFO_APRES__` (« A facturer après acompte »), ou anciennement `kind: BILLING_INFO` si enum migré.
- Ajoutées **sous une ligne sous-ouvrage (feuille)** : création **deux** lignes à libellés fixes (pas sous le lot parent qui regroupe plusieurs sous-ouvrages).
- **Budget travaux** : 0 € — exclu du total budget ouvrages et des cumuls prévisionnels chantier (périmètre « travaux » / KPIs).
- **Acompte ST** : saisi uniquement sur la ligne « Acompte 15 % », stocké en `acompteStEuro` sur le **premier mois** du chantier.

Sous le même parent (le **sous-ouvrage** concerné), pour chaque mois *m*, en notant **S** = Prév. € (rollup) **de ce sous-ouvrage** (hors lignes info facturation — en pratique la ligne ouvrage elle-même) et **B** = son **budget ligne** :

- **Prév. % chantier du mois** (ratio) : `S / B` si `B` &gt; 0, sinon 0.
- **Ligne « Acompte 15 % » — Prév. €** : `acompteStEuro(m) × (S / B)` (l’acompte ST n’est en pratique renseigné que sur le premier mois).
- **Ligne « A facturer après acompte » — Prév. €** : `max(0, Prév. € du sous-ouvrage − Prév. € de la ligne acompte)` pour le même mois (équiv. `max(0, S − …)` avec **S** = Prév. € de la ligne ouvrage parent).

Ces Prév. € sont **calculés côté rollup** (pas stockés en `forecastCompletionPercent`).

## KPI projet (période courante ou fin de tableau)

- **Total budget ouvrages** : somme des `totalBudgetEuro` des feuilles (sous-ouvrages) ou de toutes lignes selon règle d’agrégation choisie (ici : **somme des lignes feuille uniquement** pour éviter double comptage parents — **hors** lignes `BILLING_INFO`).
- **Marge brute** (affichée en %) : `(totalConstructionBudgetEuro / totalMarketEuro) - 1` avec `totalMarketEuro` = facturation mensuelle + TS (cadrage). Équiv. `(TOTAL € budgets ouvrages / (facturation mensuelle + TS)) - 1` ; ×100 via le formateur pourcentage.
- **Coefficient** : `totalMarketEuro / totalConstructionBudgetEuro` (total marché cadrage ÷ somme des budgets feuilles, comme la colonne **Budget** de la ligne « Totaux € ») si le budget travaux > 0, sinon `null`.
- **Écart prévi vs réel (cumul coût)** : `Σ plannedBudgetEuro - Σ actualSupplierCostEuro` sur la période affichée.

## Ligne « Totaux € » (par mois *m*)

Sur les **lignes feuille** (pas de sous-lignes), hors ligne avance `wi-advance` — aligné sur le corps du tableau :

| Colonne | Formule |
|---------|---------|
| **Prév. €** | `Σ plannedBudgetEuro` |
| **Réel €** | `Σ actualSupplierCostEuro` |
| **Écart €** | `Σ (plannedBudgetEuro − actualSupplierCostEuro)` par ligne (= écart coût prévi vs réel fournisseur) |
| **RàF €** | `Σ remainingToInvoiceLineEuro` par ligne pour le mois *m* |

## Avancement fournisseur (par mois *m*, part sous-traitance)

**Sous-traitance** : sous-ouvrages feuilles rattachés à un lot (`parentId` défini). **Totaux du mois** : mêmes sommes que la ligne « Totaux € » ci-dessus.

1. **Prévisionnel (budget)** : `(Σ plannedBudgetEuro sur sous-traitance) / (Σ plannedBudgetEuro toutes feuilles du mois)` si dénominateur > 0.
2. **Réel** : `(Σ actualSupplierCostEuro sur sous-traitance) / (Σ actualSupplierCostEuro toutes feuilles du mois)` si dénominateur > 0.

## Pied de colonne « Avancement client » (cumuls fin de mois)

Pour le mois *m* :

1. **Client avant amortissement acompte** : `cumulativeClientInvoicedExVatEuro(m) / totalBillableExVatEuro`.
2. **Client après amortissement acompte** : `(cumulativeClientInvoicedExVatEuro(m) + cumulativeAdvanceAmortizationEuro(m)) / totalBillableExVatEuro` (MVP : amortissement traité comme « progression » contractuelle).

`totalBillableExVatEuro` est un **paramètre projet** en base ; à la création du chantier il est initialisé au **total marché** (non saisi à part : il apparaît dans les tableaux / KPI).

## Ligne « Avancement prév. cumulé » (prévisionnel)

Pour chaque mois *m* (ordre des colonnes du tableau) :

- **€ cumulés** : somme des `plannedBudgetEuro` des **lignes feuille** pour les mois d’index 0 à *m* inclus (prévision d’échelonnement cumulée).
- **%** : `min(1, € cumulés / totalConstructionBudgetEuro)` si le budget travaux chantier > 0, sinon affichage neutre.

La **dernière colonne** du prévisionnel correspond donc au cumul prévu sur tout l’horizon affiché.

**Saisie** : pour un mois *m*, si le cumul des Prév. € feuilles sur les mois **strictement avant** *m* est déjà **≥ 100 %** du budget travaux chantier, les cellules Prév. % / Prév. € de ce mois sont **non modifiables** (répartition à ajuster sur les mois encore ouverts).
