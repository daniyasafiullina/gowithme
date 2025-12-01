import { render, screen } from "@testing-library/react";
import Admin from "../../src/pages/Admin";

jest.mock("../../src/hooks/useUserDoc", () => ({
  useUserDoc: () => ({ role: "admin" }),
}));

test("renders Admin dashboard with headings", () => {
  render(<Admin />);
  expect(screen.getByText(/Admin Dashboard/)).toBeInTheDocument();
});
