import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Trips from "../../src/pages/TripList";

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  query: jest.fn(),
  orderBy: jest.fn(),
  where: jest.fn(),
  getDocs: jest.fn(),
  doc: jest.fn(),
  setDoc: jest.fn(),
  addDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
}));

jest.mock("../../src/firebase", () => ({
  auth: { currentUser: { uid: "test-user" } },
  db: {},
}));

import { getDocs, updateDoc, deleteDoc } from "firebase/firestore";

describe("TripList Page", () => {
  const mockTrips = [
    {
      id: "trip1",
      title: "Rome",
      startDate: "2025-11-01",
      endDate: "2025-11-10",
      ownerId: "test-user",
    },
    {
      id: "trip2",
      title: "Madrid",
      startDate: "2025-12-01",
      endDate: "2025-12-05",
      ownerId: "test-user",
    },
  ];

  beforeEach(() => {
    getDocs.mockResolvedValue({
      docs: mockTrips.map((trip) => ({
        id: trip.id,
        data: () => trip,
      })),
    });
  });

  test("renders trips", async () => {
    render(<Trips />, { wrapper: MemoryRouter });

    expect(await screen.findByText("Rome")).toBeInTheDocument();
    expect(screen.getByText(/2025-11-01 → 2025-11-10/)).toBeInTheDocument();
    expect(screen.getByText("Madrid")).toBeInTheDocument();
  });

  test("can start editing a trip", async () => {
    render(<Trips />, { wrapper: MemoryRouter });

    const editButtons = await screen.findAllByTitle("Edit trip");
    fireEvent.click(editButtons[0]);

    expect(screen.getByDisplayValue("Rome")).toBeInTheDocument();
  });

  test("prevents saving with empty title", async () => {
    render(<Trips />, { wrapper: MemoryRouter });

    const editButtons = await screen.findAllByTitle("Edit trip");
    fireEvent.click(editButtons[0]);

    const input = screen.getByDisplayValue("Rome");
    fireEvent.change(input, { target: { value: "" } });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(updateDoc).not.toHaveBeenCalled();
  });

  test("deletes a trip", async () => {
    window.confirm = jest.fn(() => true);
    render(<Trips />, { wrapper: MemoryRouter });

    const deleteButtons = await screen.findAllByTitle("Delete trip");
    fireEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(deleteDoc).toHaveBeenCalled();
    });
  });
});

test("saves edited trip with valid data", async () => {
  render(<Trips />, { wrapper: MemoryRouter });

  const editButtons = await screen.findAllByTitle("Edit trip");
  fireEvent.click(editButtons[1]);

  const input = screen.getByDisplayValue("Madrid");
  fireEvent.change(input, { target: { value: "Barcelona" } });

  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => {
    expect(updateDoc).toHaveBeenCalled();
  });
});

test("cancels editing a trip", async () => {
  render(<Trips />, { wrapper: MemoryRouter });

  const editButtons = await screen.findAllByTitle("Edit trip");
  fireEvent.click(editButtons[0]);

  expect(screen.getByDisplayValue("Rome")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  await waitFor(() => {
    expect(screen.queryByDisplayValue("Rome")).not.toBeInTheDocument();
  });
});

test("handles Firestore error when saving edit", async () => {
  updateDoc.mockRejectedValueOnce(new Error("Firestore update error"));
  console.error = jest.fn();

  render(<Trips />, { wrapper: MemoryRouter });

  const editButtons = await screen.findAllByTitle("Edit trip");
  fireEvent.click(editButtons[0]);

  const input = screen.getByDisplayValue("Rome");
  fireEvent.change(input, { target: { value: "Florence" } });

  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => {
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("saveEdit error:"),
      expect.any(Error)
    );
  });
});

test("edit cancel resets editing state", async () => {
  render(<Trips />, { wrapper: MemoryRouter });

  const editButtons = await screen.findAllByTitle("Edit trip");
  fireEvent.click(editButtons[0]);

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByDisplayValue("Rome")).not.toBeInTheDocument();
});

test("displays loading state before trips render", async () => {
  render(<Trips />, { wrapper: MemoryRouter });

  expect(screen.getByText("Loading…")).toBeInTheDocument();

  await screen.findByText("Rome");
});
