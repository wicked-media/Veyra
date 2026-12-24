import { cache } from "react";
import { firmClock, getOrganisation, type FirmClock } from "@veyra/core";
import { getDb } from "./db";
import { requireAppSession } from "./session";

/** Resolves the signed-in firm and its clock once per request. */
export const getFirmContext = cache(async () => {
  const session = await requireAppSession();
  const organisation = await getOrganisation(await getDb(), session.actor);
  return { session, organisation, clock: firmClock(organisation.timezone) };
});

export async function getFirmClock(): Promise<FirmClock> {
  return (await getFirmContext()).clock;
}
