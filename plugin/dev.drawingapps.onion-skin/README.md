# Onion Skin

Onion skin helper for the ReveriePaint layer window: **one toggle dims every layer and
group except the one you are drawing on**, so the active layer pops out of the canvas.

## Features

- **One toggle**: dims all non-target layers to a preset opacity (default 15%)
- **Collapsible drawer**: a lightweight chevron on the panel background unfolds the
  dim-opacity slider (0%–90%) with ReveriePaint's native expand animation
- **Live follow**: switching layers re-anchors instantly (with a 20ms state check that
  self-heals even if an event is dropped)
- **Group aware**: the target's parent groups never dim (they would fade the target too);
  when the target **is** a group, everything inside the group stays at 100%
- **Safe by design**: masks are never dimmed (mask opacity is mask strength); a one-time
  snapshot restores every layer exactly as before on toggle-off, canvas exit, or document
  switch
- **Undo friendly**: opacity writes are batched into single undo steps via `layers.setProps`

## Usage

- **Tap** the action (bindable to stylus key / shortcut, suggested `Ctrl+Alt+O`): toggle
  on/off
- **Hold** (shortcut / stylus key): expand the opacity drawer
- **Panel**: drag the floating panel next to the layer window; the chevron row expands the
  slider drawer

## Permissions

| Permission | Why |
|---|---|
| `layer_read` | Read the layer tree (target + group chain) and opacity snapshot |
| `layer_write` | Batch dim/restore layer opacities |
| `document_meta` | Current layer + layer/document events for auto-follow and auto-restore |

## Install

Import `dev.drawingapps.onion-skin.revplugin` from Plugin Manager (or install from the
Plugin Market), confirm the permissions, and bind the "Onion skin" action where you like.
