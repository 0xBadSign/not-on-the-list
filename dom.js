// Two small helpers instead of a framework. Children are always text or elements, never markup.

const fill = (element, children) => element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false && child !== ''));

/** `h('p', {class: 'x'}, 'text', child)` */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key in element && key !== 'class') element[key] = value;
    else element.setAttribute(key, value);
  }
  fill(element, children);
  return element;
}

export function svg(tag, props, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(props)) element.setAttribute(key, value);
  fill(element, children);
  return element;
}
