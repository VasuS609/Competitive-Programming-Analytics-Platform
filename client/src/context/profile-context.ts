import { createContext } from "react";
import type { ProfileContextValue } from "../contracts";

export const ProfileContext = createContext<ProfileContextValue | null>(null);
