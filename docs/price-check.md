---
title: Price Check
---

<!-- omit in toc -->
## Price Check

Generally the main feature people use EE2 for, this allows you to search the [Trade Site](https://www.pathofexile.com/trade2) for items similar to yours.

This page itself is not describing **how** to price check, and is instead attempting to describe what all the various elements of the price check UI do & how to use them.

For a shorter description, see [Quick Start](/quick-start)

<!-- omit in toc -->
## Table of Contents

- [Overview](#overview)
- [Window Header](#window-header)
- [Name Block](#name-block)
- [Item Properties](#item-properties)
- [Item Editor](#item-editor)
  - [Augments](#augments)
    - [Auto-Apply](#auto-apply)
  - [Catalysts](#catalysts)
- [Stat Filters](#stat-filters)
  - [Basic Structure](#basic-structure)
  - [Tags](#tags)
  - [Pseudos](#pseudos)
    - [Properties](#properties)
  - [Uniques](#uniques)
  - [Modified Number Notice](#modified-number-notice)
- [Additional Filters/Info](#additional-filtersinfo)
- [Online Filters](#online-filters)
- [Trade Link](#trade-link)
- [Search Results](#search-results)
- [Rate Limit](#rate-limit)

## Overview

<!-- Image should have below numerical items highlighted with numbered boxes -->
![Example rare price check](/reference-images/RareCheck.png)

<!-- no toc -->
1. [Overview](#overview)
   - This header appears on many widgets when opened. It includes the current div/currency ratio, selected league and button to close the UI
2. [Name Block](#name-block)
   - Includes the a toggle for the name of the BaseType & the item class, and the corrupted state of the item
3. [Item Properties](#item-properties)
   - Various filters (see below) for the item's properties, such as sockets, item level, and quality. These are typically the filters on the left side of the trade site
4. [Item Editor](#item-editor)
   - Appears on certain items, allows adding socketables & changing catalyst type
5. [Stat Filters](#stat-filters)
   - All the various stat filters
6. [Additional Filters/Info](#additional-filtersinfo)
   - Some switches for hidden stat filters & information on what modifiers contribute to stat filters
7. [Online Filters](#online-filters)
   - Available after searching, filters from the "online" section of the trade site
8. [Trade Link](#trade-link)
   - Link directly to the search used
9. [Search Results](#search-results)
   - List of results from the trade site, with a couple columns of information
10. [Rate Limit](#rate-limit)
    - Component to view current rate limit status

## Window Header

![Window Header Image](/reference-images/windowHeader.png)

Basically just shows the current exchange rate of your selected core currency & divines using [poe.ninja](https://poe.ninja), the currently selected trade league, and a close button nobody has ever clicked.

NOTE: You can change the core currency between exalts & chaos in settings

## Name Block

![Name Block](/reference-images/namePlate.png)
![Name Block](/reference-images/namePlate2.png)

Displays the item's class or basetype on the left and the corruption status on the right. Clicking either will cycle between class & basetype or corrupted/not corrupted.

## Item Properties

![Item Properties](/reference-images/itemProps.png)

Almost all the various filters on the left panel of the trade site. Basically any that are not dependent 100% on the stat filters like DPS & defense stats.
They can be enabled/disabled by clicking on them, and any that display a number can be changed via clicking the number and entering a new value or clicking a scrolling.

Current filters:

- Gem Socket Count
- Map Tier
- Awarded Ascendancy Points
- Area Level
- Item Rarity
- Item Level
- Stack Size
- Rune Socket Count (available)
- Gem Level
- Quality
- Unidentified Tier
- Unidentified
- Desecrated
- Foil Unique
- Mirrored
- Sanctified
- Ultimatum Hint (which Fate is the reward)

## Item Editor

![Item Editor](/reference-images/itemEditor.png)

Allows adding socketables into equipment or applying catalysts to rings, amulets, and jewels. The **main purpose** of this, is to check if it is worth adding some socketable or catalyst to an item **before** spending the currency on it. With that in mind, it will also display the estimated cost of adding the crafting currency at the top & below the results.

When these are applied to stats, an indicator will appear next to the effected stat:

![Attack Speed Increased](/reference-images/attackSpeedInc.png)

### Augments

![augment view](/reference-images/augments.png)

Augments can be viewed in a couple different categories, then able to be applied by selecting an augment and clicking the socket to apply it to. This will update all the stat filters to account for the new modifier. If there is already a socket with an augment, clicking on it with a selected augment will replace the existing one & remove its stats from the filters.

#### Auto-Apply

For certain socketables that are used extremely frequently, you can choose to have them auto-applied to specific item categories, item type (weapon, armour, caster) or all items. The general idea is most marital weapons will, by default, want to socket in Greater Iron Runes, so it can show that DPS without socketing them (useful when IDing random rares). Alternatively, when crafting a lot of one general item, you can auto apply the socketables you plan to use to check if it is good enough to use them on.

![auto apply menu](/reference-images/auto-apply.png)

At the bottom of the item editor is the section for saving currently applied augments. The dropdown can select when category of items these socketables should be applied on, with more narrow ones taking precedence over broader ones (ie, if Marital Weapons has augment A setup, and class Swords has another, when checking Swords, augment B will be applied instead of augment A).

Clear button will remove the currently saved auto-apply for the category in the dropdown & does not clear the augments in the current editor.

For quickly clearing augments without price checking the specific item, go to the bottom of the price check settings (in the "advanced dropdown") and remove any saved auto-apply entries for the socketables you want to clear.

![remove augment settings](/reference-images/augmentRemoveSettings.png)

### Catalysts

![Item Editor](/reference-images/catalyst.png)

Catalysts can be applied to rings, amulets, and jewels to increase some of the modifiers on them. Since these are applied in common increments, there is a simple selector at the top to choose how much quality to apply, at common breakpoints. The cost calculation for these assumes you are very unlucky and only get 1 quality per catalyst. Statistically for 20 quality this is almost impossible so assume the cost will be less than what is displayed.

## Stat Filters

![Stat Filter](/reference-images/itemStats.png)

Each stat filter corresponds to (usually) one stat filter line on the trade site. There are a couple special cases but save for pseudos, it should almost match.

### Basic Structure

![Single stat filter](/reference-images/singleStatFilter.png)

As a baseline, all stat filters have a checkbox to enable or disable the filter, the text of the filter, and min/max boxes to edit the values used.

The min/max filters will usually be filled in with only 1 value to start, indicating it will match any stats with that value or better. It does have some additional functionality for making it easier to interact with.

- Selecting an empty cell will fill it with the default min/max based on your selected stat-fill type, exact or %.
- You can right click a cell to empty it quickly.
- When a cell has the number selected (highlighted) the scroll wheel can be used to increment or decrement the value, to allow not having to use the keyboard.

### Tags

![filter tags](/reference-images/statTags.png)

Tags will be underneath some filters denoting what type of modifier is contributing to that stat. Filters without any will most of the time be explicit stats.

### Pseudos

Pseudos sum up any modifier that will contribute to a pseudo filter on the trade site and puts them into one. These are preferred for stats like Resistances since many very similar items may exist but only with just a different resistance on them. In cases where the actual type is important, it will be in the hidden section for the highest contributing value.

#### Properties

![prop filters](/reference-images/weaponFilters.png)

There are some "fake" pseudo like filter rows as well, these usually correspond to the weapon and equipment filters on the trade site.

A slightly special case for these is elemental damage, which also has some selectors for changing what type of elemental damage it should filter on. This is done via a NOT filter on the trade site for other element damage, so will leave out some that have very minor amounts of elemental damage of other types. Right clicking a specific damage type will apply the NOT filters but not the number for elemental damage, simply filtering out those with other elemental damages w/o caring on how much elemental damage others have.

![prop filters](/reference-images/elementalDamage.png)

### Uniques

![unique slider](/reference-images/uniqueSlider.png)

Unique stats will have a slider underneath them to make it more intuitive what the range of the rolls that stat could have. Specific rolls that may be variable are also marked as "variants".

### Modified Number Notice

![quality](/reference-images/qualityNotice.png)

A marker will show next to filters whose values are modified by EE2, in the above showing that it has been increased to the 20% quality the trade site will add.

## Additional Filters/Info

## Online Filters

## Trade Link

## Search Results

## Rate Limit
