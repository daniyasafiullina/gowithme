import React from "react";
import { render, screen } from "@testing-library/react";
import ShareDialog from "../../src/components/ShareDialog";
import { getDoc } from "firebase/firestore";

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  getDocs: jest.fn().mockResolvedValue({ docs: [] }),
  getDoc: jest.fn(),
}));

jest.mock("../../src/firebase", () => ({
  db: {},
}));

describe("ShareDialog", () => {
  beforeEach(() => {
    getDoc.mockReset();
    getDoc.mockResolvedValue({ exists: () => false });
  });

  test("renders ShareDialog heading when open", async () => {
    render(
      <ShareDialog
        tripId="trip1"
        ownerId="owner123"
        currentUserId="owner123"
        open={true}
        onClose={() => {}}
      />
    );

    expect(await screen.findByText("Share this trip")).toBeInTheDocument();
  });

  test("displays trip owner email if found", async () => {
    getDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ email: "owner@example.com" }),
    });

    render(
      <ShareDialog
        tripId="trip1"
        ownerId="owner123"
        currentUserId="owner123"
        open={true}
        onClose={() => {}}
      />
    );

    expect(await screen.findByText(/owner@example.com/)).toBeInTheDocument();
  });
});
