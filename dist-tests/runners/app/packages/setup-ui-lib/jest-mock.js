const actual = jest.requireActual('setup-ui-lib');

export default { ...actual, getUiValue: () => 'mocked UI value' };
