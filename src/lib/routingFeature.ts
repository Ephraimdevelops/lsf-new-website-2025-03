// Release this client flag together with the compatible additive backend.
// The backend independently controls dispatch and revalidates every action.
export const routineRoutingEnabled = import.meta.env.VITE_ROUTINE_ROUTING_ENABLED === 'true';
