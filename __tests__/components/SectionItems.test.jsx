import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SectionItems from "../../src/components/SectionItems";


jest.mock("../../src/firebase", () => ({
  db: {},
}));


const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockAddDoc = jest.fn();
const mockDoc = jest.fn();

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  addDoc: (...args) => mockAddDoc(...args),
  deleteDoc: (...args) => mockDeleteDoc(...args),
  doc: (...args) => mockDoc(...args),
  updateDoc: (...args) => mockUpdateDoc(...args),
  orderBy: jest.fn(),
  query: jest.fn(),
  onSnapshot: jest.fn((_, callback) => {
    callback({
      docs: [
        {
          id: "item1",
          data: () => ({
            title: "Test Item",
            done: false,
          }),
        },
      ],
    });
    return () => {};
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test("renders SectionItems with empty state", () => {

  const { onSnapshot } = require("firebase/firestore");
  onSnapshot.mockImplementationOnce((_, cb) => {
    cb({ docs: [] });
    return () => {};
  });

  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  expect(screen.getByText(/No items yet/i)).toBeInTheDocument();
});

test("renders SectionItems with one item", () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  expect(screen.getByText(/Test Item/i)).toBeInTheDocument();
});

test("can toggle add item form", () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));
  expect(screen.getByPlaceholderText(/New item/i)).toBeInTheDocument();
});

test("can cancel add item form", () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));
  fireEvent.click(screen.getByTitle("Cancel"));
  expect(screen.queryByPlaceholderText(/New item/i)).not.toBeInTheDocument();
});

test("adds new item on submit", async () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));

  const input = screen.getByPlaceholderText(/New item/i);
  fireEvent.change(input, { target: { value: "My new item" } });
  fireEvent.click(screen.getByTitle("Add item"));

  await waitFor(() => {
    expect(mockAddDoc).toHaveBeenCalled();
  });
});

test("toggles checkbox", async () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  const checkbox = screen.getByRole("checkbox");
  fireEvent.click(checkbox);

  await waitFor(() => {
    expect(mockUpdateDoc).toHaveBeenCalled();
  });
});

test("does not add item if input is empty", async () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));

  fireEvent.change(screen.getByPlaceholderText(/New item/i), {
    target: { value: "   " },
  });

  fireEvent.click(screen.getByTitle("Add item"));

  await waitFor(() => {
    expect(mockAddDoc).not.toHaveBeenCalled();
  });
});

test("handles pressing Enter to submit new item", async () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));

  const input = screen.getByPlaceholderText("New item…");
  fireEvent.change(input, { target: { value: "Museum ticket" } });
  fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

  await waitFor(() => {
    expect(mockAddDoc).toHaveBeenCalled();
  });
});

test("handles pressing Escape to cancel adding new item", () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));

  const input = screen.getByPlaceholderText("New item…");
  fireEvent.change(input, { target: { value: "Test input" } });
  fireEvent.keyDown(input, { key: "Escape", code: "Escape" });

  expect(screen.queryByPlaceholderText("New item…")).not.toBeInTheDocument();
});

test("handles empty input gracefully", async () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));

  fireEvent.change(screen.getByPlaceholderText("New item…"), {
    target: { value: "   " },
  });
  fireEvent.click(screen.getByTitle("Add item"));

  await waitFor(() => {
    expect(mockAddDoc).not.toHaveBeenCalled();
  });
});

test("does not add item if input is only whitespace", async () => {
  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  fireEvent.click(screen.getByTitle("Add new item"));

  const input = screen.getByPlaceholderText(/New item/i);
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.click(screen.getByTitle("Add item"));

  await waitFor(() => {
    expect(mockAddDoc).not.toHaveBeenCalled();
  });
});

test("displays loading state initially", () => {
  const { onSnapshot } = require("firebase/firestore");
  onSnapshot.mockImplementationOnce(() => () => {}); 

  render(<SectionItems tripId="trip123" section={{ id: "sec1" }} />);
  expect(screen.getByText(/Loading/i)).toBeInTheDocument();
});