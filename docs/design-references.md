# UI design references

Start with the mobile screens to understand the user journey. Use the chart study for event markers and the component sheet for styling. The [MVP requirements](requirements.md) define acceptance criteria. All three images are design studies with illustrative prices, timestamps, messages, and progress values.

| Reference | Use it for | Related requirements |
| --- | --- | --- |
| [Mobile web](#mobile-web) | Chat, Charts, and event conversations on phones | MVP-01, MVP-03–04, MVP-09, MVP-11–14 |
| [Chart markers](#chart-markers) | Source icons, time anchors, and event selection | MVP-06, MVP-13–14 |
| [Component sheet](#component-sheet) | Colors, typography, controls, and progress | MVP-11, MVP-13–14 |

## Mobile web

![Three phone views showing the main chat, a token chart with analysis progress, and an event conversation over the chart](mobile-web-v1.png)

[Open the full-size mobile study](mobile-web-v1.png)

| Screen | Agreed behavior | Layout proposed in the study |
| --- | --- | --- |
| AI Chat | After sign-in, open the account's chat with the agents, follow research, and ask questions during a run. | A compact agent status row, inline source links, a chart preview, and a composer above the bottom tabs. |
| Charts | Browse listed token charts, select an asset, inspect events, request analysis, and open earlier reports. | The middle screen illustrates the token detail view. The overview and manual action are still to be drawn. |
| Event details | Read the explanation, visit the source, and ask follow-ups with the token, event, and report in context. | A bottom sheet keeps part of the chart visible and places the question field within reach. |

On phones, check that the keyboard leaves the composer usable and closing the event restores the selected token and period. On desktop, support the same journey with mouse and keyboard.

**Navigation update.** Chat, Charts, and Profile sit beside the wordmark on wide screens and in a fixed bottom bar on phones. History and New chat have visible labels. Profile offers four robot avatars or a neutral icon.

**Current interface.** Charts displays timestamped CoinGecko prices for SOL, BONK and WIF. The pulse marker opens the largest observed price step and a matching report if available. Analyze now runs a price-based report. A follow-up appends the measured change and UTC interval to the current draft. Sending is manual. Website and X markers remain design references.

**Dialog behavior.** Use the [shared dialog](architecture.md#reusable-frontend-components) for history, agent selection, name editing and chart events. Deletion shows the chat title and requires explicit confirmation. Closing the confirmation returns to history without deleting the chat.

**Search.** Place the [mode selector](../README.md#search-in-chat) below the composer. Show progress while a search runs. Keep numbered citations inline and show the destination domain on each source card. Explain when no citable result was returned.

**New chat.** Center one optional help button in the empty conversation area. Keep the composer at the bottom of the chat. Help reveals a greeting and editable examples. Select an example to append it to the draft. The @ button and agent cards insert a leading mention.

**Active chat.** The four portrait cards below the conversation scroll horizontally on narrow screens. Each shows a [static robot](../frontend/src/robots.png), the localized role or personal display name, specialty, short description, and status. Use the pencil to set or reset a personal name. A leading `@Name` selects the message target. Research execution starts in a later milestone.

**Composer and messages.** Support `@` for agents and `$` for listed tokens in the same message. Keep the composer usable during long conversations. Identify the sender of each plan, finding, and completion update.

**Analysis and history.** Analyze Now updates status on the current screen. On mobile, swipe the event sheet between summary, report, and full-screen chat. Closing and reopening starts a new conversation. Earlier threads are in Chat history. Charts history groups background reports by date, newest first. Allow room for English, Ukrainian, and Polish labels on narrow screens.

## Chart markers

![Wide SOL chart with four outlined source icons, vertical time anchors, a source tooltip, and a legend](chart-source-markers.png)

[Open the full-size chart study](chart-source-markers.png)

Use **prominent source icons** for the MVP. These replace the small dots in the original component sheet. The draft uses a red outline to signal an interactive marker and a thin vertical line to connect it to the event time.

| Proposed icon | Source |
| --- | --- |
| X | Public post on X (Twitter) |
| Globe | Web article or news report |
| Megaphone | Official announcement |
| Stacked blocks | On-chain event |

Tap, click, or use the keyboard to open the event conversation. The desktop tooltip previews the source and timestamp on hover or focus. The explanation distinguishes the event from its possible effect on price.

Use **15m · 1h · 1d** for the MVP line chart, superseding the range buttons in both studies. Keep the 24-hour price change and the 15-minute detection window independent of the displayed range. Volume bars are illustrative. For overlapping sources on one move, use one icon and a badge such as `+4` for four additional sources.

## Component sheet

![Early design study with color swatches, typography, buttons, input states, warning, circular progress, price chart, and event dialog](ui-components-v1.png)

[Open the full-size component study](ui-components-v1.png)

### Draft palette

| Color | HEX | Intended use |
| --- | --- | --- |
| Deep navy | `#09152B` | Page background |
| Slate navy | `#132540` | Raised panels and dialogs |
| Forest green | `#095344` | Primary actions and text fields |
| Mint | `#59E3AE` | Chart lines, focus outlines, progress, and active controls |
| Coral red | `#FF606B` | Marker outlines and negative movement values |
| Amber | `#F4C759` | Warnings and small accents |

### Component details

- **Typography** — Use bold headings, readable body text, and aligned price figures. The font family and size scale remain open.
- **Controls** — The study pairs rectangular labeled actions with square utility buttons and a circular send control. A triangular control would need a clear directional action.
- **Charts** — The studies pair a price line with volume bars. The wide chart illustrates the legend and the phone view illustrates the compact layout.
- **Progress** — A large ring fills as background analysis advances. Pair it with a task label and show completion when the report is available.
