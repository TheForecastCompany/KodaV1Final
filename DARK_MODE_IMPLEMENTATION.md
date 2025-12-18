# Dark Mode Implementation Guide

## Overview
Dark mode has been implemented using the `appearance_settings` table from the database. The theme system uses CSS variables that automatically switch between light and dark modes based on user preferences.

## What's Been Implemented

### 1. Theme Context (`src/contexts/ThemeContext.jsx`)
- Fetches user's theme preference from `appearance_settings` table
- Supports 'light', 'dark', 'auto', and 'custom' themes
- 'auto' mode follows system preference
- Automatically applies theme to document root

### 2. Global CSS Variables (`src/index.css`)
All theme variables are defined in `:root` and `[data-theme="dark"]`:
- `--bg-primary`, `--bg-secondary`, `--bg-tertiary` - Background colors
- `--text-primary`, `--text-secondary`, `--text-tertiary` - Text colors
- `--border-color` - Border colors
- `--shadow`, `--shadow-hover` - Shadow colors
- Brand colors remain consistent (orange theme)

### 3. Updated Components
- ✅ `Home.css` - Uses theme variables
- ✅ `navbar.css` - Uses theme variables
- ✅ `Settings.jsx` - Integrated with ThemeContext
- ✅ `index.css` - Global theme variables

### 4. Integration
- `ThemeProvider` wraps the app in `index.js`
- `ThemeInitializer` component loads user theme on login
- Settings page updates theme in real-time

## How to Update Remaining CSS Files

### Step 1: Replace Hardcoded Colors
Find and replace hardcoded colors with CSS variables:

**Background Colors:**
- `#ffffff` or `white` → `var(--bg-primary)`
- `#f5f5f5` or light grays → `var(--bg-secondary)`
- `#e8e8e8` or darker grays → `var(--bg-tertiary)`

**Text Colors:**
- `#1a1a1a` or `#000000` or `black` → `var(--text-primary)`
- `#666666` or medium grays → `var(--text-secondary)`
- `#999999` or light grays → `var(--text-tertiary)`

**Borders:**
- `#ddd` or `#e0e0e0` → `var(--border-color)`

**Shadows:**
- `rgba(0, 0, 0, 0.1)` → `var(--shadow)`
- `rgba(0, 0, 0, 0.15)` → `var(--shadow-hover)`

### Step 2: Update Component-Specific Colors
For components that need special handling:

**Cards/Containers:**
```css
.card {
  background-color: var(--bg-primary);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
  box-shadow: 0 4px 12px var(--shadow);
}
```

**Inputs/Forms:**
```css
input, textarea, select {
  background-color: var(--bg-primary);
  border: 2px solid var(--input-border);
  color: var(--text-primary);
}

input:focus {
  border-color: var(--brand-orange);
}
```

**Buttons:**
```css
.button-primary {
  background: var(--brand-orange);
  color: var(--white);
}

.button-secondary {
  background: var(--bg-secondary);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}
```

### Step 3: Test Both Themes
After updating, test your component in both light and dark modes:
1. Go to Settings → Appearance
2. Toggle between Light and Dark
3. Verify all colors look good in both modes

## Components That Still Need Updates

The following components should be updated to use theme variables:

1. **Marketplace Components:**
   - `Marketplace.css`
   - `CreateListing.css`
   - `ListingDetail.css`
   - `MyListings.css`

2. **Gig Components:**
   - `GigCard.css`
   - `GigDetails.css`
   - `GigList.css`

3. **Profile Components:**
   - `FanProfileDetail.css`
   - `MusicianProfileDetail.css`
   - `VenueProfileDetail.css`

4. **Other Components:**
   - `Settings.css`
   - `Notifications.css`
   - `MessagesPage.css`
   - `FooterPage.css`
   - All other component CSS files

## Quick Reference: CSS Variable Mapping

| Light Mode | Dark Mode | Variable |
|------------|-----------|----------|
| `#ffffff` | `#1a1a1a` | `--bg-primary` |
| `#f5f5f5` | `#2a2a2a` | `--bg-secondary` |
| `#e8e8e8` | `#3a3a3a` | `--bg-tertiary` |
| `#1a1a1a` | `#e0e0e0` | `--text-primary` |
| `#666666` | `#b0b0b0` | `--text-secondary` |
| `#999999` | `#808080` | `--text-tertiary` |
| `#e0e0e0` | `#3a3a3a` | `--border-color` |
| `rgba(0,0,0,0.1)` | `rgba(0,0,0,0.3)` | `--shadow` |

## Notes

- Brand colors (orange) remain consistent in both themes
- Status colors (error, success, warning) are adjusted for dark mode
- Transitions are automatically handled by the `transition` property on `body`
- The theme applies immediately when changed in Settings














