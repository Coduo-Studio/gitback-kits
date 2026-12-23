jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-sensors", () => {
  throw new Error("expo-sensors was required");
});

test("the main entry never loads expo-sensors, so an app without it can use the kit", () => {
  jest.isolateModules(() => {
    expect(jest.requireActual("..")).toHaveProperty("GitbackProvider");
  });
});

test("the shake subpath is what loads expo-sensors", () => {
  jest.isolateModules(() => {
    expect(() => jest.requireActual("../shake")).toThrow("expo-sensors was required");
  });
});
