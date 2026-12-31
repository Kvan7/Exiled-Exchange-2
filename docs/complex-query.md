---
title: Too Complex Query
---

This is the standard error message you will see for this error:

![complex](/reference-images/complex.png)

Either you have to log in using the built-in browser to raise the limit, or open the query in your default browser.

To enable the built-in browser, open Settings>Price Check>Enable Builtin Browser. Note the disclaimer.

![builtinSettings](/reference-images/builtin-browser.png)

Hitting "Browser" from the error message will open in the built-in browser, if it is enabled, otherwise will open in your default browser

To open in your default browser, hit the arrow to the right of "trade" before searching the item. Selecting "Trade" will open the trade page in the built-in browser.

![tradeButton](/reference-images/tradeButton.png)

If there are further issues, or you don't want to use the builtin browser for auth, disable the "Use Pseudo" option in settings. (under Price Check)

---------------

## How Complexity Works

When performing a search, the trade site will rate how complicated a certain query is to run. In theory, higher complexity searches are harder/more expensive to run on the databases storing the trade listings. The more stats added, boxes checked, or options selected will increase the complexity of the query. Some filters are more expensive than others, ie weighted sum.
