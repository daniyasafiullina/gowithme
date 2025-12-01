const mockAddDoc = jest.fn(() => Promise.resolve({ id: "mockTrip123" }));
const mockSetDoc = jest.fn(() => Promise.resolve());
const mockCollection = jest.fn(() => "mockCollectionRef");
const mockDoc = jest.fn(() => "mockDocRef");

jest.mock("../../src/firebase", () => ({
  auth: { currentUser: { uid: "mock-user" } },
  db: {},
  addDoc: (...args) => mockAddDoc(...args),
  setDoc: (...args) => mockSetDoc(...args),
  collection: (...args) => mockCollection(...args),
  doc: (...args) => mockDoc(...args),
}));

global.fetch = jest.fn(() =>
  Promise.resolve({
    json: () => Promise.resolve([{ lat: "48.8566", lon: "2.3522" }]),
  })
);

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { act } from "react-dom/test-utils";

import CreateTrip from "../../src/pages/CreateTrip";

beforeAll(() => {
  jest.spyOn(window, "alert").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

beforeEach(() => {
  fetch.mockClear();
  mockAddDoc.mockClear();
});

describe("CreateTrip Component", () => {
  beforeEach(() => {
    fetch.mockClear();
    mockAddDoc.mockClear();
    mockSetDoc.mockClear();
  });

  test("renders form inputs and create button", () => {
    render(
      <MemoryRouter>
        <CreateTrip />
      </MemoryRouter>
    );

    expect(
      screen.getByPlaceholderText(/paris, hawaii, japan/i)
    ).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /create/i })).toBeInTheDocument();
  });

  test("opens calendar when clicking start date", () => {
    render(
      <MemoryRouter>
        <CreateTrip />
      </MemoryRouter>
    );

    const dateBtns = screen.getAllByRole("button", { name: "—" });

    fireEvent.click(dateBtns[0]);

    expect(screen.getByText(/clear dates/i)).toBeInTheDocument();
    expect(screen.getByText(/done/i)).toBeInTheDocument();
  });

  test("allows typing into title input", () => {
    render(
      <MemoryRouter>
        <CreateTrip />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/paris/i);
    fireEvent.change(input, { target: { value: "Tokyo" } });

    expect(input.value).toBe("Tokyo");
  });

  test("falls back to default location if fetch fails", async () => {
    fetch.mockImplementationOnce(() => Promise.reject("Network error"));

    render(
      <MemoryRouter>
        <CreateTrip />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/paris/i), {
      target: { value: "Nowhere" },
    });

    fireEvent.click(screen.getByRole("button", { name: /create/i }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
  });
});

// -------------------- EXTRA TEST --------------------
test("selects start and end dates and updates button labels", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  const [startBtn, endBtn] = screen.getAllByRole("button", { name: "—" });

  fireEvent.click(startBtn);

  const days = screen
    .getAllByRole("button")
    .filter((b) => /^\d+$/.test(b.textContent));

  fireEvent.click(days[5]);
  fireEvent.click(endBtn);
  fireEvent.click(days[10]);

  expect(startBtn.textContent).not.toBe("—");
  expect(endBtn.textContent).not.toBe("—");
});

test("prevents submission if title is empty", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("button", { name: /create/i }));
  expect(mockAddDoc).not.toHaveBeenCalled();
});

test("alerts if end date is before start date", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  const [startBtn, endBtn] = screen.getAllByRole("button", { name: "—" });
  fireEvent.click(startBtn);

  const days = screen
    .getAllByRole("button")
    .filter((btn) => /^\d+$/.test(btn.textContent));

  fireEvent.click(days[10]);
  fireEvent.click(endBtn);
  fireEvent.click(days[5]);

  fireEvent.click(screen.getByRole("button", { name: /create/i }));

  expect(window.alert).toHaveBeenCalledWith("Failed to create trip.");
});

test("geocoding fetch uses title in query", async () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  const input = screen.getByPlaceholderText(/paris/i);
  fireEvent.change(input, { target: { value: "Lisbon" } });

  fireEvent.click(screen.getByRole("button", { name: /create/i }));

  await waitFor(() => {
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("Lisbon"));
  });
});

test("clears selected dates when Clear dates is clicked", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  const [startBtn] = screen.getAllByRole("button", { name: "—" });
  fireEvent.click(startBtn);

  const days = screen
    .getAllByRole("button")
    .filter((b) => /^\d+$/.test(b.textContent));

  fireEvent.click(days[3]);
  fireEvent.click(screen.getByText(/clear dates/i));

  expect(startBtn.textContent).toBe("—");
});

test("clicking 'Done' closes the calendar popup", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  const [startBtn] = screen.getAllByRole("button", { name: "—" });
  fireEvent.click(startBtn);

  expect(screen.getByText(/clear dates/i)).toBeInTheDocument();

  fireEvent.click(screen.getByText(/done/i));

  expect(screen.queryByText(/clear dates/i)).not.toBeInTheDocument();
});

test("can navigate calendar months with ‹ › buttons", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  const [startBtn] = screen.getAllByRole("button", { name: "—" });
  fireEvent.click(startBtn);

  const nextBtn = screen.getByRole("button", { name: "›" });
  const prevBtn = screen.getByRole("button", { name: "‹" });

  fireEvent.click(nextBtn);
  fireEvent.click(prevBtn);
  fireEvent.click(prevBtn);

  expect(screen.getAllByText(/20\d{2}/).length).toBeGreaterThan(0);
});

test("calendar is hidden initially", () => {
  render(
    <MemoryRouter>
      <CreateTrip />
    </MemoryRouter>
  );

  expect(screen.queryByText(/clear dates/i)).not.toBeInTheDocument();
});
