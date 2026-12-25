import type { NewPlugin } from 'pretty-format';
import prettyFormat, { plugins } from 'pretty-format';
import type { JsonElement, JsonNode, TestInstance } from 'test-renderer';

import type { MapPropsFunction } from './map-props';
import { defaultMapProps } from './map-props';

const JSX_FORMATTED_ELEMENT_TYPE = Symbol.for('react.test.json');

export type FormatElementOptions = {
  /** Minimize used space. */
  compact?: boolean;

  /** Highlight the output. */
  highlight?: boolean;

  /** Filter or map props to display. */
  mapProps?: MapPropsFunction | null;
};

/***
 * Format given instance as a pretty-printed string.
 *
 * @param instance Instance to format.
 */
export function formatElement(
  instance: TestInstance | null,
  { compact, highlight = true, mapProps = defaultMapProps }: FormatElementOptions = {},
) {
  if (instance == null) {
    return '(null)';
  }

  const { children, ...props } = instance.props;
  const childrenToDisplay = typeof children === 'string' ? [children] : undefined;

  return prettyFormat(
    {
      $$typeof: JSX_FORMATTED_ELEMENT_TYPE,
      type: instance.type,
      props: mapProps ? mapProps(props) : props,
      children: childrenToDisplay,
    },
    {
      plugins: [plugins.ReactTestComponent, plugins.ReactElement],
      printFunctionName: false,
      printBasicPrototype: false,
      highlight,
      min: compact,
    },
  );
}

export function formatElementList(instances: TestInstance[], options?: FormatElementOptions) {
  if (instances.length === 0) {
    return '(no elements)';
  }

  return instances.map((instance) => formatElement(instance, options)).join('\n');
}

export function formatJson(
  json: JsonNode | JsonNode[],
  { compact, highlight = true, mapProps = defaultMapProps }: FormatElementOptions = {},
) {
  return prettyFormat(json, {
    plugins: [getElementJsonPlugin(mapProps), plugins.ReactElement],
    highlight,
    printBasicPrototype: false,
    min: compact,
  });
}

function getElementJsonPlugin(mapProps?: MapPropsFunction | null): NewPlugin {
  return {
    test: (val) => plugins.ReactTestComponent.test(val),
    serialize: (element: JsonElement, ...rest) => {
      const elementToPrint =
        mapProps && element.props ? { ...element, props: mapProps(element.props) } : element;
      return plugins.ReactTestComponent.serialize(elementToPrint, ...rest);
    },
  };
}
