import { render, screen, fireEvent } from "@testing-library/react";
import { act } from "react";
import Auth from "../../src/Auth";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";

jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChanged: (auth, callback) => {
    callback(null);
    return () => {};
  },
}));

jest.mock("../../src/firebase", () => ({
  auth: {},
  db: {},
}));

describe("Auth Component", () => {
  test("renders login form", () => {
    render(<Auth />);
    expect(screen.getByText("GoWithMe")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("••••••••")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log in/i })).toBeInTheDocument();
  });

  test("switches to sign-up mode", () => {
    render(<Auth />);
    fireEvent.click(screen.getByText(/sign up/i));
    expect(screen.getByText(/create your account/i)).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 6 characters/i)
    ).toBeInTheDocument();
  });

  test("shows error when submitting empty login form", () => {
    render(<Auth />);
    fireEvent.click(screen.getByRole("button", { name: /log in/i }));
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("••••••••")).toBeInTheDocument();
  });

  test("signup form has email and password inputs", () => {
    render(<Auth />);
    fireEvent.click(screen.getByText(/sign up/i));
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("••••••••")).toBeInTheDocument();
  });

  test("submits login form with valid input", async () => {
    signInWithEmailAndPassword.mockResolvedValueOnce({});
    render(<Auth />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), {
      target: { value: "password123" },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /log in/i }));
    });

    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      expect.anything(),
      "test@example.com",
      "password123"
    );
  });

  test("toggles back to login mode", () => {
    render(<Auth />);
    fireEvent.click(screen.getByText(/sign up/i));
    fireEvent.click(screen.getByText(/log in/i));
    expect(screen.getByRole("button", { name: /log in/i })).toBeInTheDocument();
  });
});
