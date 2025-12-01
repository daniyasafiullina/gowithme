export default {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  transform: {
    "^.+\\.[jt]sx?$": "babel-jest"
  },
  moduleNameMapper: {
    "\\.(css|less|scss|sass)$": "identity-obj-proxy",
    "leaflet/dist/images/marker-icon.png": "<rootDir>/__mocks__/leaflet-mock-icon.js",
    "leaflet/dist/images/marker-icon-2x.png": "<rootDir>/__mocks__/leaflet-mock-icon.js",
    "leaflet/dist/images/marker-shadow.png": "<rootDir>/__mocks__/leaflet-mock-icon.js"
  },
  
};