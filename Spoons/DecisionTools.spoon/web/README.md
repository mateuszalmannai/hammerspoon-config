# Decision tools

Nine small tools for making and recording decisions, in one popup: Hyper+D shows and hides it. Start from your question:

| Your question | Tool | What you get | Shortcut |
| --- | --- | --- | --- |
| One idea: should I do it? | [PMI](#pmi) | The arguments for and against, weighed up | ⌘1 |
| One idea: is it worth the money? | [Cost-benefit](#cost-benefit) | Net benefit in euros, benefit-cost ratio and ROI | ⌘7 |
| Several options: which one, by clear criteria? | [Decision matrix](#decision-matrix) | A ranking by weighted criteria | ⌘4 |
| Several options or tasks: which one, by gut preference? | [Paired comparison](#paired-comparison) | A ranking from choosing between two at a time | ⌘3 |
| Many tasks: what first? | [Eisenhower matrix](#eisenhower-matrix) | Tasks sorted into do, schedule, delegate and drop | ⌘2 |
| Many problems: where to start? | [Pareto](#pareto) | The few groups that make up most of the total | ⌘5 |
| A plan: what could go wrong? | [Risk analysis](#risk-analysis) | Risks sorted by urgency | ⌘6 |
| An earlier decision: why? | [History](#history) | Saved analyses to reopen | ⌘8 |
| A decision just made: was it a good one? | [Decision journal](#decision-journal) | A reminder to review it, and how often you were right | ⌘9 |

The same as a picture: your question on the left, the tool in the middle and what you get on the right. The widths mean nothing.

```mermaid
---
config:
  sankey:
    showValues: false
    width: 1000
    height: 520
    linkColor: source
    nodeAlignment: justify
---
sankey-beta

One idea: should I do it?,PMI,1
One idea: should I do it?,Cost-benefit,1
Several options: which one?,Decision matrix,1
Several options: which one?,Paired comparison,1
Many tasks: what first?,Paired comparison,1
Many tasks: what first?,Eisenhower matrix,1
Many problems: where to start?,Pareto,1
A plan: what could go wrong?,Risk analysis,1
An earlier decision: why?,History,1
A decision just made: was it good?,Decision journal,1
PMI,Arguments weighed up,1
Cost-benefit,Net benefit in euros,1
Decision matrix,Ranking by weighted criteria,1
Paired comparison,Ranking by gut preference,2
Eisenhower matrix,"Do, schedule, delegate or drop",1
Pareto,The few groups that matter most,1
Risk analysis,Risks sorted by urgency,1
History,Saved analyses to reopen,1
Decision journal,How often you were right,1
```

What works the same everywhere is under [What all tools share](#what-all-tools-share). How the web app is adapted to the popup, and how to change it, is in [DEVELOPMENT.md](DEVELOPMENT.md).

<a id="what-all-tools-share"></a>

## What all tools share

- **Switching:** ⌘1 to ⌘9 open the tools, as listed above. So the tools' own number shortcuts need Ctrl: Ctrl+1-9 and 0 for a criterion's weight in the decision matrix and an item's impact in Pareto, ⌃⌘1-5 for the importance in PMI.
- **Closing:** Esc closes an open dialog, otherwise the popup.
- **Help:** the round "?" button explains the current tool. So does the ? key, unless you are typing in a field.
- **Saving:** entries are saved automatically and are still there when you reopen the popup.

The seven analysis tools (all but History and the decision journal) also have the same row of buttons. The journal has it without "History" and "Load Sample":

- **"History"** saves a copy of the current state under a title you enter. To reopen it, go to the History tab.
- **"Load Sample"** fills the tool with example data.
- **"Export..."** saves a JSON or CSV file to `~/Downloads`.
- **"Copy as Markdown"** copies the result and what it is based on, for pasting into your notes. If something is missing, such as scores or skipped pairs, the text says so. Add the question yourself, because the tools don't ask for one.
- **"Import"** reads JSON or CSV, up to 5 MB and 1,000 entries.
- **"Clear All"** empties the tool, after asking.

**Adding or replacing:** when you import a file, and in most tools when you load a sample over existing data, you choose between "Add to Existing", "Replace All" and "Cancel". Esc or a click beside the dialog cancels.

<a id="passing-results-on"></a>

## Passing results on

Five tools can hand their result to another one, so that you don't type it again. The arrows are the buttons to click:

```mermaid
flowchart LR
    PC["Paired comparison"] -->|Use as criteria| DM["Decision matrix"]
    DM -->|Check for risks| RA["Risk analysis"]
    DM -->|Record decision| DJ["Decision journal"]
    RA -->|Plan as tasks| EM["Eisenhower matrix"]
    PA["Pareto"] -->|Plan as tasks| EM
    EM -->|Compare in pairs| PC
```

| From | Button | To | What arrives |
| --- | --- | --- | --- |
| [Paired comparison](#paired-comparison) | "Use as criteria" | [Decision matrix](#decision-matrix) | The options as criteria, weighted by win rate |
| [Decision matrix](#decision-matrix) | "Check for risks" | [Risk analysis](#risk-analysis) | An option's low scores as draft risks |
| [Decision matrix](#decision-matrix) | "Record decision" | [Decision journal](#decision-journal) | An option as the decision, the others and its strongest criteria |
| [Pareto](#pareto) | "Plan as tasks" | [Eisenhower matrix](#eisenhower-matrix) | The priority groups as tasks in "Schedule" |
| [Risk analysis](#risk-analysis) | "Plan as tasks" | [Eisenhower matrix](#eisenhower-matrix) | The critical risks as tasks in "Do First" |
| [Eisenhower matrix](#eisenhower-matrix) | "Compare in pairs" | [Paired comparison](#paired-comparison) | The "Do First" tasks as options |

- **Where to find them:** "Use as criteria" is at the top of the "Results", "Check for risks" and "Record decision" are next to each option in the ranking, and "Plan as tasks" is below the "Priority Groups" in Pareto and below the "Critical" risks in the risk analysis. "Compare in pairs" is below the "Do First" tasks. They open the other tool, and the first one keeps its data.
- **The decision journal** only fills in its form, so that you can add what you expect. If the form still has an unsaved entry, it asks first.
- **If the other tool is empty,** it takes the result over at once.
- **If it has data,** it asks "Add to Existing", "Replace All" or "Cancel". "Replace All" removes everything in that tool, so in the decision matrix also the options and scores.
- **What is already there:** with "Add to Existing", a criterion with the same name gets the new weight and keeps its scores. A risk with the same text stays as it is, with your ratings, and a task with the same text stays in its quadrant. New options in the paired comparison clear the comparisons made so far, because their pairs are missing; if all are already there, nothing changes.

## The tools

### PMI

Should I do this? PMI (Plus, Minus, Interesting) collects the arguments around one idea, weights them by importance and shows which side carries more weight.

**Use it when** you have a single proposal and want to get past a gut feeling. To compare several options, use the decision matrix or paired comparison; if the arguments are amounts of money, use cost-benefit.

**How to use it:**

1. Type an argument in "Type an item to evaluate..." and pick its "Importance:" from 1 to 5 (3 is preselected).
2. Press Enter to add it to "Uncategorized", or press ⌘P, ⌘M or ⌘I to add it straight to "Plus", "Minus" or "Interesting".
3. Sort the uncategorized items with each item's "Move to..." menu.
4. Click an item's number to change its importance: each click adds 1, and 5 goes back to 1.
5. Read the totals and the verdict at the bottom.

**How to read the result:** each category's score is the sum of its items' importance. The verdict compares the three scores:

| Verdict | Condition |
| --- | --- |
| "Plus wins", "Minus wins" or "Interesting wins" | That category alone has the highest score |
| "Tied decision" | Two or three categories share the highest score |
| "Add items to see decision" | Nothing is in Plus, Minus or Interesting yet |

The verdict shows the winner's own score, not its lead. Uncategorized items don't count.

**Example:** switching to a cheaper phone plan. Plus: lower bill (5) and no contract (3) = 8. Minus: weaker coverage (4) and no roaming (2) = 6. Interesting: less data might change habits (2) = 2. The verdict is "Plus wins", "8 points". Raise both Minus items by one and it becomes "Tied decision", "8 points each".

**Good to know:**

- "Interesting" competes with the other two, so many interesting items can win the verdict. Read that as "find out more", not as yes or no.
- The × in a category's header deletes all its items, after asking.

<a id="eisenhower-matrix"></a>

### Eisenhower matrix

What should I do now, plan, hand over or drop? It sorts tasks into four quadrants by urgency and importance.

**Use it when** you have a pile of tasks and need to decide how to handle each one. To rank tasks against each other, use paired comparison; to find the few causes behind most of a problem, use Pareto.

**How to use it:**

1. Choose the quadrant next to "Add to:" ("Do First" is preselected).
2. Type the task in "Enter a task to prioritize..." and press Enter. The chosen quadrant stays selected for the next task.
3. Move a task by dragging it, with its "Move to..." menu, or by focusing it and pressing the arrow keys.
4. Delete finished tasks with the bin icon; there is no "done" state.

**How to read the result:** the quadrant is the result. You choose it yourself; the tool calculates no score and only counts the tasks in each quadrant.

| | Urgent | Not urgent |
| --- | --- | --- |
| **Important** | "Do First": do it now, yourself | "Schedule": set aside time for it |
| **Not important** | "Delegate": hand it over or batch it | "Eliminate": minimize or drop it |

**Example:** "Fix the broken checkout" and "Send the report due today" go to Do First, "Plan next quarter" to Schedule, "Answer routine requests" to Delegate and "Reorganize old bookmarks" to Eliminate. If the report's deadline moves to next month, focus it and press → to move it to Schedule.

```mermaid
quadrantChart
    x-axis Urgent --> Not urgent
    y-axis Not important --> Important
    quadrant-1 Schedule
    quadrant-2 Do First
    quadrant-3 Delegate
    quadrant-4 Eliminate
    Fix the checkout: [0.15, 0.8]
    Report due today: [0.3, 0.65]
    Plan next quarter: [0.75, 0.75]
    Routine requests: [0.25, 0.25]
    Old bookmarks: [0.75, 0.2]
```

**Good to know:**

- Tasks stay in the order you added them within a quadrant; you can't reorder them.
- **"Compare in pairs"** (see [Passing results on](#passing-results-on)) helps when "Do First" is full: the paired comparison ranks its tasks. The button shows from 2 tasks on and takes up to 10. The ranking stays in the paired comparison; the matrix doesn't change.
- Shift+Enter starts a new line in a task. Export such tasks as JSON, because the CSV import reads each line as a separate row.

<a id="paired-comparison"></a>

### Paired comparison

Which of these options do I actually prefer? The tool shows two options at a time, you pick one, and it ranks them all by how often they won.

**Use it when** you have 2 to 10 comparable options and a gut preference, but no clear criteria. If you can name the criteria, use the decision matrix; for a single yes/no idea, use PMI.

**How to use it:**

1. Type an option in the input field and press Enter. Repeat for each option.
2. Click "Start Comparing (n pairs)" or press ⌘Enter.
3. For each pair, click the option you prefer, or press ⌘← or ⌘→.
4. If you can't decide, click "Skip This Comparison" or press ⌘S.
5. After the last pair, read the "Results". "Run New Comparison" starts again with the same options.
6. If the options are criteria for another decision, click "Use as criteria". The decision matrix opens with them as weighted criteria.

**How to read the result:** *n* options give n × (n − 1) / 2 pairs, in random order: 5 options make 10 pairs, 10 options make 45. The ranking uses win rate = wins / (wins + losses) × 100. Equal win rates are ordered by number of wins, then by the order in which you added the options. The first row is the "Top Choice".

**Example:** options A, B, C and D make 6 pairs. D beats A and B, A beats B and C, B beats C, and you skip C against D.

| Rank | Option | Wins | Losses | Win rate |
| --- | --- | --- | --- | --- |
| 1 | D | 2 | 0 | 100.0% |
| 2 | A | 2 | 1 | 66.7% |
| 3 | B | 1 | 2 | 33.3% |
| 4 | C | 0 | 2 | 0.0% |

```mermaid
flowchart LR
    D -->|beats| A
    D -->|beats| B
    A -->|beats| B
    A -->|beats| C
    B -->|beats| C
    D -.-|skipped| C
```

**Good to know:**

- A skipped pair is left out of the calculation, so an option with few comparisons can rank high.
- **"Use as criteria"** (see [Passing results on](#passing-results-on)) turns win rates into weights: 1 + 9 × win rate, rounded.
    - Price, Battery, Screen and Weight with win rates of 100%, 67%, 33% and 0% become criteria with the weights 10, 7, 4 and 1. In the matrix you then only add the laptops and score them.
    - An option that was never compared gets the weight 5, and a message names it.
- There is no undo. A second click right after a choice is ignored until the next pair appears.
- Both export formats can be imported again with their results. The CSV lists the options by rank.

<a id="decision-matrix"></a>

### Decision matrix

Which option is best when several criteria matter, and some matter more than others? You score each option on each criterion, and the tool adds up the weighted scores.

**Use it when** you can name the criteria for choosing between several options. If you only have a gut preference, use paired comparison; if the question is whether one plan pays off, use cost-benefit.

**How to use it:**

1. With "Add as:" set to "Criterion (with weight)", choose a "Weight:" from 1 to 10 (default 5), type the criterion and press Enter.
2. Switch "Add as:" to "Option" and add the options.
3. In the "Score Matrix", choose a score from 1 to 10 for every option and criterion. 10 is always best, so a cheap option gets a high score for cost.
4. Read the ranking under "Results", which updates with every change.
5. Read "How stable is the result?" under the ranking. It shows at which weight another option would win.
6. To try another weight, click a criterion's weight number in the list. Each click adds 1, and 10 goes back to 1.

**How to read the result:** the weighted score is the sum of score × weight over all criteria. "Relative %" is that score divided by the highest one, so the "Top Choice" always has 100%. It shows the distance to the leader, not how good an option is.

**Example:** three options, with C's support not scored yet:

| Option | Cost (weight 8) | Speed (weight 5) | Support (weight 3) | Weighted score | Relative % |
| --- | --- | --- | --- | --- | --- |
| B | 9 | 5 | 6 | 72 + 25 + 18 = 115 | 100% |
| A | 6 | 9 | 7 | 48 + 45 + 21 = 114 | 99% |
| C | 7 | 6 | - | 56 + 30 + 0 = 86 | 75% |

B and A are practically tied. C could still win: a 10 for support would bring it to 116.

**How stable is the result?** You choose the weights by feel. The table under the ranking shows whether the same option would still win if you had picked a slightly different number. In the example above, B scores 9 on cost and A scores 6, so B is ahead mainly because it is cheap. If cost matters a little less and everything else stays the same, A overtakes:

| Weight of cost | B | A | Winner |
| --- | --- | --- | --- |
| 8 (now) | 115 | 114 | B |
| 7 | 115 - 9 = 106 | 114 - 6 = 108 | A |

One step down costs B 9 points, but A only 6. The tool tries this for every criterion, with every weight from 1 to 10, and shows the nearest lower and the nearest higher weight at which another option wins, and which one:

| Criterion | Weight now | Lower: who wins | Higher: who wins |
| --- | --- | --- | --- |
| Cost | 8 | 7: A | – |
| Speed | 5 | – | 6: A |
| Support | 3 | – | 5: A |

- **How to read a row:** if you lower cost to 7, A wins. However high you raise it, B still wins.
- **A small change is enough:** here, 1 point on cost or speed makes A win. Be sure of those weights before you decide, or treat the two options as equally good.
- **"–"** means that B keeps the lead in that direction. If every cell shows it, no single weight changes the result, so there is no need to argue about the weights.
- **A tie isn't a win:** with a weight of 4 for support, A and B have the same points, so the table shows 5. If options already share first place, there is no winner to check, and a message says so.
- **In your notes:** "Copy as Markdown" includes the check. If no single weight changes the result, it copies one sentence instead of the table, and if options share first place, it leaves the check out.
- **What it doesn't check:** changes to several weights at once, and changes to scores. Missing scores count as 0, and a note says how many there are.

**Good to know:**

- An unscored cell (`-`) counts as 0, so fill in every cell before you trust the ranking.
- You can add up to 10 criteria and 10 options.
- ⌘C switches to adding a criterion (so it doesn't copy text here), ⌘O to adding an option, and ⌘E exports JSON.
- "Reset Scores" clears the scores but keeps criteria and options.
- "Add to Existing" matches criteria and options by name. It keeps your scores and only fills empty cells from the file.
- If you can't say how much each criterion matters, compare the criteria in [paired comparison](#paired-comparison) and click "Use as criteria" there (see [Passing results on](#passing-results-on)). If that would make more than 10 criteria, nothing changes and a message says so.
- **"Check for risks"** next to an option in the ranking drafts a risk for every criterion on which that option scores 5 or less, such as "B: weak on Support (3/10)". The ratings are only a starting point:
    - The probability comes from the score: 1-2 gives 5, 3-4 gives 4, and 5 gives 3.
    - The impact is half the criterion's weight, rounded up.
    - A criterion without a score makes no risk, but a message names it.
    - To compare the runner-up's risks, go back, click its button too and choose "Add to Existing".
- **"Record decision"** next to an option (see [Passing results on](#passing-results-on)) works for any option with a score, not just the winner. The option's rank, its points and up to three of its strongest criteria (scored above 5) become the reasons.

### Pareto

Which few groups of problems, tasks or causes make up most of the total? It ranks groups by score and marks the ones that together stay within 80%.

**Use it when** you have many items that fall into groups and want to know which groups to tackle first. To sort single tasks by urgency, use the Eisenhower matrix; to choose between options, use the decision matrix or paired comparison.

**How to use it:**

1. Type `/group` and a name (for example `/group Billing`) in the input field and press Enter. Repeat for each group.
2. Choose the "Scoring" method: "Frequency", "Impact" or "Custom".
3. Type each item and press Enter. With "Impact", first pick a value under "Impact (1-10):" (default 5).
4. Assign each new item with its "Move to group..." menu.
5. With "Custom", right-click a group and choose "Set Custom Score" (0 to 10,000), or focus the group (Tab to it) and press Enter.
6. Read the table under "Analysis", and click "Show Chart" for the chart.

**How to read the result:**

| Scoring | Group score |
| --- | --- |
| Frequency | Number of items in the group |
| Impact | Sum of its items' impact values |
| Custom | The score you set |

"Share %" is the group's part of the total, and "Cumulative %" the running total from the highest score down. A group is "★ Priority" if its cumulative share is 80% or less; if even the top group is above 80%, only that one is marked, and while all scores are 0, none is. In the chart, bars are scores (priority groups in colour, the others grey), the orange line is the cumulative share and the dashed line is 80%.

**Example:** with "Frequency", 20 complaints split into Login 9, Billing 6, Delivery 3 and Other 2. The cumulative shares are 45%, 75%, 90% and 100%, so Login and Billing are the priority: half of the groups, 75% of the complaints.

```mermaid
xychart-beta
    title "Share per group (bars), cumulative share and 80% limit (lines)"
    x-axis [Login, Billing, Delivery, Other]
    y-axis "Share of complaints (%)" 0 --> 100
    bar [45, 30, 15, 10]
    line [45, 75, 90, 100]
    line [80, 80, 80, 80]
```

**Good to know:**

- The group that crosses 80% is not marked, so the priority groups often cover less than 80%.
- Ungrouped items don't count.
- **"Plan as tasks"** (see [Passing results on](#passing-results-on)) makes one task of each priority group, not of its items.
    - In the example, Login and Billing become tasks in "Schedule": the analysis shows that they are important, but not how urgent they are.
    - Move the urgent ones to "Do First" in the Eisenhower matrix.
- The × on a grouped item moves it back to "Ungrouped Items"; on an ungrouped item it deletes it.
- Double-click a group name to rename it. With "Impact", click an item's impact number to raise it by 1 (10 goes back to 1).
- Exports don't restore custom scores or the scoring method. Use "History" to keep them.

<a id="risk-analysis"></a>

### Risk analysis

Which risks need action now, and which can you live with? It places each risk in one of four quadrants by probability and impact.

**Use it when** you have a plan and want to sort what could go wrong. To weigh money, use cost-benefit; to list the good and bad sides of one idea, use PMI.

**How to use it:**

1. Type a risk in "Enter a risk to assess...".
2. Choose "Probability (1-5):" and "Impact (1-5):", from 1 (Very Low) to 5 (Very High). Both start at 3.
3. Press Enter. The risk appears in its quadrant, and your ratings stay selected for the next one.
4. Adjust a risk with its "P:" and "I:" sliders; it changes quadrant by itself.
5. Deal with "Critical" first, then prepare for "Monitor".

**How to read the result:** a rating of 4 or 5 counts as high, 1 to 3 as low.

| Quadrant | Probability | Impact | What to do |
| --- | --- | --- | --- |
| Critical | 4-5 | 4-5 | Act now |
| Monitor | 1-3 | 4-5 | Watch, prepare a response |
| Mitigate | 4-5 | 1-3 | Make it less likely |
| Accept | 1-3 | 1-3 | Note it, no action needed |

Each risk also shows a "Score", probability × impact, out of 25. The score doesn't decide the quadrant. "High Risk" at the top counts Critical plus Monitor.

**Example:** for an outdoor event, rain (P 4, I 4) scores 16 and is Critical; a power cut (P 2, I 5) scores 10 and is Monitor; late guests (P 5, I 2) also score 10 but are Mitigate; a missing sign (P 3, I 3) scores 9 and is Accept. "Avg Score" is 11.3 and "High Risk" is 2 (50.0%).

```mermaid
quadrantChart
    x-axis Low probability --> High probability
    y-axis Low impact --> High impact
    quadrant-1 Critical
    quadrant-2 Monitor
    quadrant-3 Accept
    quadrant-4 Mitigate
    Rain: [0.65, 0.65]
    Power cut: [0.25, 0.85]
    Late guests: [0.85, 0.25]
    Missing sign: [0.4, 0.4]
```

**Good to know:**

- The [decision matrix](#decision-matrix) can draft risks for an option: click "Check for risks" next to it there.
- **"Plan as tasks"** (see [Passing results on](#passing-results-on)) makes a task of each critical risk, highest score first. In the example, Rain becomes "Reduce risk: Rain" in "Do First". The button only shows while there are critical risks.
- With a risk focused (Tab to it), ↑ and ↓ change its impact, → and ← its probability.
- Risks are listed in the order you added them, not by score. Their text can't be edited, and the delete button doesn't ask first.

<a id="cost-benefit"></a>

### Cost-benefit

Is this worth the money? It adds up the costs and benefits of one plan in euros and shows the net benefit, benefit-cost ratio and ROI for one year.

**Use it when** you can put a euro amount on most of what a decision costs and brings. If the arguments are not about money, use PMI; to compare several options, use the decision matrix; for uncertain events, use risk analysis.

**How to use it:**

1. Enter a "Description" (up to 200 characters) and an "Amount (€)".
2. Choose the "Type": "Cost" or "Benefit".
3. Choose the "Category": "One-time" or "Recurring". For recurring items, also set the "Frequency" to "Monthly" or "Yearly".
4. Press Enter or click "Add Item". The type, category and frequency stay selected for the next item.
5. Read the summary cards and the bar below them, which update at once.

**How to read the result:** monthly amounts count × 12; yearly and one-time amounts count once.

| Card | Formula | Meaning |
| --- | --- | --- |
| "Net Benefit" | total benefits − total costs | above 0: benefits outweigh costs |
| "Benefit-Cost Ratio" | total benefits / total costs | above 1 "Favorable", exactly 1 "Break-even", below 1 "Unfavorable" |
| "ROI" | net benefit / total costs × 100 | the net gain or loss as a percentage of the costs |

**Example:** a tool costs €3,000 once and €200 a month, and saves €750 a month. Costs are 3,000 + 2,400 = €5,400 and benefits €9,000, so the net benefit is €3,600, the ratio 1.67 ("Favorable") and the ROI 66.7%.

**Good to know:**

- The result covers one year only. A one-time cost counts in full, so an investment that pays off over several years can look worse than it is.
- With benefits but no costs, the ratio and ROI show "N/A".
- Items can't be edited: delete and add them again.

### History

What did I decide earlier, and on what basis? It lists the snapshots you saved from the seven analysis tools and loads them back.

**Use it when** you want to keep an analysis before you change or clear it, or look at an old one again. It doesn't analyse anything itself, so start in one of the other tools.

**How to use it:**

1. In any of the seven analysis tools, click "History", enter a title and click "Save". Nothing is saved to the history automatically.
2. Open the History tab and, if needed, filter the list with the "All Tools" menu.
3. Click "View" to see the saved data as raw JSON.
4. Click "Restore" and confirm to load the snapshot into its tool.
5. Click "Delete" to remove one entry, or "Clear All History" to remove all of them.

```mermaid
flowchart LR
    T["Analysis in a tool"] -->|"History button, title, Save"| H["Entry in the History tab"]
    H -->|Restore| T
    H -->|View| J["Raw data as JSON"]
    H <-->|"Export History, Import History"| F["JSON file"]
```

**How to read the result:** the newest entry comes first. Each shows its title, tool, date, time and a one-line summary, such as the number of items and, depending on the tool, the winner, the count per quadrant or the net benefit.

**Example:** you save a cost-benefit analysis with three items as "Tool purchase". Its entry reads "3 items: Net 3.600 €, BCR 1.67". You then try other amounts, and later use "Restore" to get the original three items back.

**Good to know:**

- It keeps the 50 newest entries. Saving another one drops the oldest without a warning.
- An entry is a copy: later changes in the tool don't alter it, and it stays in the list after a restore.
- A restored snapshot replaces the tool's current data at once. Save that to the history first if you want to keep it.
- "Export History" (⌘E) saves all entries as one JSON file, even when the list is filtered. "Import History" (⌘I) adds a file's entries and skips those you already have.

<a id="decision-journal"></a>

### Decision journal

Was that a good decision? The journal keeps what you decided, what you expected and how sure you were, and asks you later what happened.

**Use it when** you have made a decision whose result you will only see in weeks or months. To compare options first, use the decision matrix, which can hand its result over.

**How to use it:**

1. Fill in "What did you decide?", or click "Record decision" next to an option in the decision matrix. The matrix also fills in what you decided against and why, which are optional.
2. Say what you expect to happen, as something you can check later, and how sure you are (70% is preselected).
3. Pick the review date (three months ahead is preselected; it can be typed as DD.MM.YYYY, picked from the calendar or set from 1 month to 1 year with the buttons) and click "Record decision" or press ⌘Enter.
4. When a review is due, a notification reminds you once a day, from 9:00 on. Click it to open the journal.
5. Click "Review", which also works before the date, and say what happened, whether it came true, and whether the decision was good with what you knew then.

**How to read the result:** after three reviews, "How sure, how right" shows how often you were right at each confidence, such as "80% sure: came true 5 of 8 times, partly 1". "Partly" doesn't count as right. If you are right less often than you are sure, you are overconfident.

**Good to know:**

- The result and the quality of the decision are separate questions, because a good decision can turn out badly.
- You can edit an entry until it is reviewed, for example to move the date. After that you can only delete it.
- What you type is kept while you look at another tool, both in the form for a decision and in a review. "Cancel" in a review discards it.
- "Import" with "Add to Existing" skips entries you already have, even if the file has a review for them. A CSV file has no line breaks within a text; JSON keeps them.
- The reminder needs Hammerspoon. In a browser, the due entries are only at the top of the list.
