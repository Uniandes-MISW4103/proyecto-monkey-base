/**
 * Generates a unique CSS selector path for a given DOM element.
 *
 * @param {Element} element - The DOM element for which to generate the CSS selector path.
 * @returns {string|undefined} The unique CSS selector path for the element
 *
 * @example
 * const element = document.querySelector('.my-class');
 * const selectorPath = cssSelectorPath(element);
 * console.log(selectorPath); // e.g., "div#parent > span.my-class:nth-of-type(2)"
 **/
const cssSelectorPath = (element) => {
  if (!element) return;

  const getSelector = (el) => {
    if (el.id) return `#${el.id}`;
    // else if (el.className)
    //   return `${el.tagName.toLowerCase()}.${el.className
    //     .split(/\s+/)
    //     .join(".")}`;
    return el.tagName.toLowerCase();
  };

  let [curr, selector, path] = [element, "", []];
  while (curr) {
    selector = getSelector(curr);
    if (selector.includes("#")) {
      path.unshift(selector);
      break;
    }

    // Check if the selector is unique
    const siblings = Array.from(curr.parentNode?.children || []);
    const sameTagSiblings = siblings.filter((s) => s.tagName === curr.tagName);

    if (sameTagSiblings.length > 1) {
      selector += `:nth-of-type(${sameTagSiblings.indexOf(curr) + 1})`;
    }

    path.unshift(selector);
    curr = curr.parentElement;
  }
  return path.join(" > ");
};

/**
 * The visible elements among a selector's matches (or a jQuery set) in the application's document.
 * @param {Window} win the application's window
 * @param {string|JQuery} elements a selector or the elements to filter
 * @returns {JQuery} the elements that are not hidden
 */
const visible = (win, elements) =>
  Cypress.$(elements, win.document).filter(
    (_i, element) =>
      !Cypress.dom.isHidden(element) && win.getComputedStyle(element).display !== "none"
  );

/**
 * Custom Cypress command to generate a random position within the viewport.
 * @param {function} getRandomInt function that generates a random integer
 * @returns {Cypress.Chainable<{x: number, y: number}>} A wrapped object with (x,y) coordinates.
 *
 * @example
 * cy.randomPosition(min, max).then(({ x, y }) => cy.log(`Random position: (${x}, ${y})`));
 */
Cypress.Commands.add(
  "rElement",
  { prevSubject: "window" },
  (win, randomFn, state) => {
    state.pos.x = randomFn(0, state.viewport.w);
    state.pos.y = randomFn(0, state.viewport.h);
    const element = win.document.elementFromPoint(state.pos.x, state.pos.y);
    const target = cssSelectorPath(element);
    // With no visible element at the position, the click goes to the position itself.
    const candidate =
      target && visible(win, target).length
        ? cy.get(target).then(($candidates) => visible(win, $candidates).first())
        : undefined;

    return cy.wrap({
      element: candidate,
      pos: state.pos,
      type: "Random Position",
    });
  }
);

Cypress.Commands.add("rClickable", { prevSubject: "window" }, (win, randomFn) => {
  const tags = ["a", "button", "input", "select", "textarea"];
  const target = tags[randomFn(0, tags.length - 1)];
  const type = `Clickable ${target} Element`;

  if (!visible(win, target).length) return cy.wrap({ element: null, type });

  const element = cy.get(target).then(($candidates) => {
    const $visibleCandidates = visible(win, $candidates);
    return $visibleCandidates.eq(randomFn(0, $visibleCandidates.length - 1));
  });

  return cy.wrap({ element, type });
});

/**
 * Custom Cypress command to perform a random click action on an element.
 * @param {function} randomFn function that generates a random integer
 * @returns {Cypress.Chainable} A wrapped element.
 *
 * @example
 * cy.get("selector").randomClick(randomInt);
 */
Cypress.Commands.add(
  "rClick",
  { prevSubject: true },
  ({ element, pos, type }, randomFn, callback) => {
    const actions = !!element
      ? [
          () => element.click({ force: true }),
          () => element.dblclick({ force: true }),
          () => element.rightclick({ force: true }),
          () => element.trigger("mouseover", { force: true }),
        ]
      : [
          () => cy.get("body").click(pos.x, pos.y, { force: true }),
          () => cy.get("body").dblclick(pos.x, pos.y, { force: true }),
          () => cy.get("body").rightclick(pos.x, pos.y, { force: true }),
          () => cy.get("body").trigger("mouseover", pos.x, pos.y, { force: true }),
        ];
    const names = ["single click", "double click", "right click", "hover"];
    const index = randomFn(0, actions.length - 1);

    const isExecutable = !!element || !!pos;
    if (isExecutable) actions[index]();

    callback({
      title: "Click",
      value: {
        type: type,
        subtype: isExecutable ? names[index] : "not executable",
        ...(pos && { position: `(${pos.x}, ${pos.y})` }),
      },
    });
  }
);

const scrollDown = (randomFn, state) => {
  const maxScrollableY = Math.min(state.viewport.maxY, state.viewport.h);
  state.pos.y = randomFn(state.pos.y, maxScrollableY);
  cy.log("scroll down");
};

const scrollRight = (randomFn, state) => {
  const maxScrollableX = Math.min(state.viewport.maxX, state.viewport.w);
  state.pos.x = randomFn(state.pos.x, maxScrollableX);
  cy.log("scroll right");
};

const scrollUp = (randomFn, state) => {
  state.pos.y = randomFn(0, state.pos.y);
  cy.log("scroll up");
};

const scrollLeft = (randomFn, state) => {
  state.pos.x = randomFn(0, state.pos.x);
  cy.log("scroll left");
};

Cypress.Commands.add("rScroll", (randomFn, state, callback) => {
  const actions = [scrollDown, scrollRight, scrollUp, scrollLeft];
  const names = ["scroll down", "scroll right", "scroll up", "scroll left"];
  const previousPosition = `(${state.pos.x}, ${state.pos.y})`;

  const index = randomFn(0, actions.length - 1);
  actions[index](randomFn, state);
  cy.scrollTo(state.pos.x, state.pos.y, {
    duration: 500,
    ensureScrollable: false,
  });

  callback({
    title: "Scroll",
    value: {
      type: names[index],
      previousPosition,
      newPosition: `(${state.pos.x}, ${state.pos.y})`,
    },
  });
});
