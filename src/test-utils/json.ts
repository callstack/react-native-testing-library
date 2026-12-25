import type { JsonNode } from 'test-renderer';

type JsonPropsMapper = {
  [key: string]: unknown;
};

export function mapJsonProps(node: JsonNode | JsonNode[] | null, mapper: JsonPropsMapper) {
  if (Array.isArray(node)) {
    return node.map((child) => mapNodeProps(child, mapper));
  }

  return node && mapNodeProps(node, mapper);
}

function mapNodeProps(node: JsonNode, mapper: JsonPropsMapper): JsonNode {
  if (typeof node === 'string') {
    return node;
  }

  const resultProps: Record<string, unknown> = { ...node.props };
  Object.keys(mapper).forEach((key) => {
    if (key in node.props) {
      resultProps[key] = mapper[key];
    }
  });

  const resultElement = { ...node, props: resultProps };
  Object.defineProperty(resultElement, '$$typeof', {
    value: Symbol.for('react.test.json'),
  });

  return resultElement;
}
