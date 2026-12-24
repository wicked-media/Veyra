import type { MatterParty } from "@veyra/core";
import { Card, CardContent, CardHeader, CardTitle } from "@veyra/ui";

export function PartiesChapter({ parties }: { parties: MatterParty[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Parties and representatives</CardTitle>
        <span className="text-[11px] text-faint">{parties.length} recorded</span>
      </CardHeader>
      {parties.length === 0 ? (
        <CardContent>
          <p className="text-sm text-muted">No parties have been recorded for this matter.</p>
        </CardContent>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-shell">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th className="hidden md:table-cell">Organisation</th>
                <th className="hidden lg:table-cell">Contact</th>
              </tr>
            </thead>
            <tbody>
              {parties.map((party) => (
                <tr key={party.id}>
                  <td className="font-medium text-ink">{party.name}</td>
                  <td className="capitalize text-muted">{party.role.replace(/_/g, " ")}</td>
                  <td className="hidden text-muted md:table-cell">{party.organisation ?? "—"}</td>
                  <td className="hidden text-muted lg:table-cell">{party.email ?? party.phone ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
