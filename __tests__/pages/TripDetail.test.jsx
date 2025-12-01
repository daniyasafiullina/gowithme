import { render, screen, waitFor } from "@testing-library/react";
import TripDetail from "../../src/pages/TripDetail";
import { MemoryRouter, Routes, Route } from "react-router-dom";

jest.mock("../../src/firebase", () => ({
  db: {},
  auth: {
    currentUser: { uid: "mockUser" },
  },
}));

jest.mock("firebase/auth", () => ({
  onAuthStateChanged: (auth, callback) => {
    callback({ uid: "mockUser" });
    return () => {};
  },
}));

jest.mock("firebase/firestore", () => {
  return {
    doc: jest.fn(),
    getDoc: jest.fn(() =>
      Promise.resolve({
        exists: () => true,
        id: "trip123",
        data: () => ({
          title: "Amsterdam Adventure",
          ownerId: "mockUser",
          map: {
            center: { lat: 52.3676, lng: 4.9041 },
            zoom: 10,
          },
        }),
      })
    ),
    getDocs: jest.fn(() => Promise.resolve({ docs: [] })),
    collection: jest.fn(),
    addDoc: jest.fn(),
    updateDoc: jest.fn(),
    deleteDoc: jest.fn(),
    orderBy: jest.fn(),
    query: jest.fn(),
    onSnapshot: jest.fn((_, cb) => {
      cb({ docs: [] });
      return () => {};
    }),
  };
});

jest.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="map">{children}</div>,
  TileLayer: () => <div>TileLayer</div>,
  Marker: () => <div>Marker</div>,
  Popup: ({ children }) => <div>{children}</div>,
  useMap: () => ({ setView: jest.fn() }),
  useMapEvents: () => ({}),
}));

jest.mock("react-calendar", () => () => <div data-testid="calendar" />);
jest.mock("../../src/components/TripMarkers", () => () => (
  <div>TripMarkers</div>
));
jest.mock("../../src/components/ShareDialog", () => () => (
  <div>ShareDialog</div>
));
jest.mock("../../src/components/SectionItems", () => () => (
  <div>SectionItems</div>
));

beforeEach(() => {
  jest.clearAllMocks();
});

test("displays trip title after loading", async () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByText("Amsterdam Adventure")).toBeInTheDocument();
  });
});

test("shows 'Trip not found' when Firestore returns no trip", async () => {
  require("firebase/firestore").getDoc.mockImplementationOnce(() =>
    Promise.resolve({
      exists: () => false,
    })
  );

  render(
    <MemoryRouter initialEntries={["/trip/unknown-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByText("Trip not found.")).toBeInTheDocument();
  });
});

test("auto-creates default sections when none exist", async () => {
  const { getDocs, addDoc } = require("firebase/firestore");

  getDocs.mockResolvedValueOnce({ docs: [] });

  getDocs.mockResolvedValueOnce({
    docs: [
      { id: "s1", data: () => ({ title: "Sightseeings" }) },
      { id: "s2", data: () => ({ title: "Food" }) },
      { id: "s3", data: () => ({ title: "Museums" }) },
    ],
  });

  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(addDoc).toHaveBeenCalledTimes(3);
  });
});

test("shows Share button for the owner", async () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByText("Share")).toBeInTheDocument();
  });
});

test("navigates to Day Planner when button clicked", async () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
        <Route
          path="/trip/:id/day/:day"
          element={<div>Day Planner Page</div>}
        />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => screen.getByText("Amsterdam Adventure"));

  const btn = screen.getByText("📅 Day Planner");
  btn.click();

  await waitFor(() => {
    expect(screen.getByText("Day Planner Page")).toBeInTheDocument();
  });
});

test("shows loading message initially", () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  expect(screen.getByText("Loading…")).toBeInTheDocument();
});

test("renders the map container", async () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByTestId("map")).toBeInTheDocument();
  });
});

test("displays shared members list", async () => {
  const { onSnapshot } = require("firebase/firestore");

  onSnapshot.mockImplementationOnce((_, cb) => {
    cb({
      docs: [
        {
          id: "userA",
          data: () => ({ role: "editor" }),
        },
      ],
    });
    return () => {};
  });

  const { getDoc } = require("firebase/firestore");
  getDoc.mockResolvedValueOnce({
    exists: () => true,
    data: () => ({ email: "userA@test.com" }),
  });

  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByText(/userA@test.com/)).toBeInTheDocument();
  });
});

test("opens Share dialog when owner clicks share button", async () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => screen.getByText("Amsterdam Adventure"));

  const btn = screen.getByText("Share");
  btn.click();

  expect(screen.getByText("ShareDialog")).toBeInTheDocument();
});

test("creates a new custom list section", async () => {
  const { addDoc } = require("firebase/firestore");

  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => screen.getByText("Amsterdam Adventure"));

  const input = screen.getByPlaceholderText("e.g. Food, Museums, Hotels");
  const addBtn = screen.getByText("Add");

  input.value = "Hotels";
  input.dispatchEvent(new Event("input", { bubbles: true }));

  addBtn.click();

  await waitFor(() => {
    expect(addDoc).toHaveBeenCalled();
  });
});

test("toggles section collapse", async () => {
  const { getDocs } = require("firebase/firestore");
  getDocs.mockResolvedValueOnce({
    docs: [{ id: "s1", data: () => ({ title: "Food", collapsed: false }) }],
  });

  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => screen.getByText("Food"));

  const title = screen.getByText("Food");

  title.click();

  await waitFor(() => {
    expect(require("firebase/firestore").updateDoc).toHaveBeenCalled();
  });
});

test("does not search when search box is empty", async () => {
  render(
    <MemoryRouter initialEntries={["/trip/test-id"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => screen.getByText("Amsterdam Adventure"));

  const btn = screen.getByText("Go");

  btn.click();

  await waitFor(() => {
    expect(require("firebase/firestore").updateDoc).not.toHaveBeenCalled();
  });
});

test("syncs map center and zoom from trip data", async () => {
  const { getDoc } = require("firebase/firestore");

  getDoc.mockImplementationOnce(() =>
    Promise.resolve({
      exists: () => true,
      data: () => ({
        title: "Test Trip",
        ownerId: "mockUser",
        map: { center: { lat: 51, lng: 9 }, zoom: 7 },
      }),
    })
  );

  render(
    <MemoryRouter initialEntries={["/trip/test"]}>
      <Routes>
        <Route path="/trip/:id" element={<TripDetail />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => screen.getByText("Test Trip"));

  expect(screen.getByTestId("map")).toBeInTheDocument();
});
