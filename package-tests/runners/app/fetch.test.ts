import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

test('`fetch` works after the preset replaces `performance`', async () => {
  const server = createServer((_, response) => response.end('response')).listen(0);
  try {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://localhost:${port}`);
    expect(await response.text()).toBe('response');
  } finally {
    server.close();
  }
});
