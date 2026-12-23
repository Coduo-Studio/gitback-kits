jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
for (const modal of ["PostModal", "SupportModal", "ResultStep", "WriteFooter"]) {
  jest.doMock(`../Modals/${modal}`, () => {
    throw new Error(`Modals/${modal} was required`);
  });
}

test("the one screen loads without the modals, so an app can delete them", () => {
  jest.isolateModules(() => {
    expect(jest.requireActual("../Screen/FeedbackSupportScreen")).toHaveProperty("FeedbackSupportScreen");
    expect(() => jest.requireActual("../GitbackProvider")).toThrow("was required");
  });
});
