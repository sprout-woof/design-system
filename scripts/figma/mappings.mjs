// Figma REST node fields -> CSS properties/values used by this converter.
export const LAYOUT_DIRECTIONS = Object.freeze({
  HORIZONTAL: 'row',
  VERTICAL: 'column',
});

export const PRIMARY_AXIS_ALIGNMENT = Object.freeze({
  MIN: 'flex-start',
  CENTER: 'center',
  MAX: 'flex-end',
  SPACE_BETWEEN: 'space-between',
  SPACE_EVENLY: 'space-evenly',
  SPACE_AROUND: 'space-around',
});

export const COUNTER_AXIS_ALIGNMENT = Object.freeze({
  MIN: 'flex-start',
  CENTER: 'center',
  MAX: 'flex-end',
  BASELINE: 'baseline',
});

export const SPACING_PROPERTIES = Object.freeze({
  itemSpacing: 'gap',
  paddingTop: 'padding-top',
  paddingRight: 'padding-right',
  paddingBottom: 'padding-bottom',
  paddingLeft: 'padding-left',
});

export const FILL_COLOR_PROPERTIES = Object.freeze({
  TEXT: 'color',
  OTHER: 'background-color',
});

export const TEXT_STYLE_PROPERTIES = Object.freeze({
  fontSize: 'font-size',
  fontWeight: 'font-weight',
  lineHeightPx: 'line-height',
});

export const ROOT_NODE_TYPES = Object.freeze(['COMPONENT', 'FRAME', 'INSTANCE']);
