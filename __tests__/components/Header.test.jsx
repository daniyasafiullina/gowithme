import React from "react";
import { render, screen, act } from "@testing-library/react";
import Header from "../../src/components/Header";
import { MemoryRouter } from "react-router-dom";

jest.mock("firebase/auth", () => ({
  getAuth: jest.fn(() => ({
    currentUser: null,
  })),
  onAuthStateChanged: jest.fn((auth, callback) => {
    callback(null);
    return () => {};
  }),
}));

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
});

describe("Header Component", () => {
  test("shows login link for unauthenticated user", async () => {
    await act(async () => {
      render(
        <MemoryRouter>
          <Header />
        </MemoryRouter>
      );
    });

    expect(screen.getByText("Log out")).toBeInTheDocument();
  });
});
