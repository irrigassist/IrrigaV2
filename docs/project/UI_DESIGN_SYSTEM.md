# UI and Visual Design System

## 1. Primary principle

The existing Irriga interface is the baseline. Preserve its familiar
layout, navigation, forms, labels, spacing, visual hierarchy and working
interactions during modularisation.

Do not redesign the application simply because the code is being split
into modules.

## 2. Design goals

-   Clear and practical for departmental field and office work.
-   Readable on Android phones and desktop screens.
-   Fast to navigate with minimal unnecessary steps.
-   Forms should be comfortable to use on touchscreens.
-   Important status and approval information should be easy to
    recognise.
-   Tables and report previews should remain readable at narrow widths.
-   Avoid decorative elements that reduce contrast or obstruct controls.

## 3. Existing visual language

The app has been described as using a **canal-inspired theme**. Treat
the actual current CSS and screenshots as the source of truth for its
exact colours, typography, component shapes and spacing.

Do not invent a new palette or replace the current theme during
modularisation.

## 4. Mustard theme concept

A mustard/rabi-season visual direction has been explored. The idea
included subtle mustard stems, leaves and blossoms around the bottom
navigation area.

However, an earlier visual attempt was judged awkward. Therefore: - Do
not apply the mustard theme automatically. - Do not let illustrations
overlap icons, labels, hit areas or navigation controls. - If asked to
revisit it, keep botanical decoration subtle and lightweight. - Preserve
contrast, legibility, spacing and click/touch areas. - Treat it as a
separately approved visual enhancement, not part of the backend
migration.

## 5. Component consistency

When adding a new UI element: - Reuse existing button, card, input,
table, modal and status styles. - Match existing border radius, spacing
and typography. - Use consistent labels and status wording. - Keep tap
targets comfortable. - Provide visible focus states and accessible
labels. - Avoid introducing a second competing design language.

## 6. Responsive behaviour

Test at minimum: - Android phone portrait. - Narrow mobile viewport. -
Desktop/laptop viewport.

Avoid horizontal overflow except where a table/report preview
intentionally requires a scrollable region.

## 7. Theme and decoration rules

-   Function before decoration.
-   No animated decoration that affects performance or battery life.
-   No large decorative graphics behind important controls.
-   Do not reduce contrast for aesthetic reasons.
-   Keep the bottom navigation fully visible and usable.
