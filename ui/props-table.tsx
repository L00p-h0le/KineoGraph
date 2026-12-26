import type { Entry } from "@/lib/types"

export function PropsTable({ entry }: { entry: Entry }) {
  const { props, inheritsHtml } = entry
  if (!props.length && !inheritsHtml) return null
  // A setting's starting value is known even when the code does not show it.
  const starts = new Map(entry.controls.map((c) => [c.path, JSON.stringify(c.default)]))
  const described = props.some((p) => p.description)
  return (
    <section className="mt-16">
      <h2 className="text-lg font-medium tracking-tight">Props <span className="font-normal text-quiet">{props.length}</span></h2>
      {props.length > 0 && (
        <div tabIndex={0} role="region" aria-label="Props" className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left">
            <thead className="text-quiet">
              <tr className="border-b">
                {["Name", "Type", "Default", ...(described ? ["Description"] : [])].map((h) => <th key={h} scope="col" className="py-2 pr-6 font-normal">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {props.map((p) => (
                <tr key={p.path} className="border-b align-top">
                  <th scope="row" className="py-2.5 pr-6 font-mono text-[12.5px] font-normal whitespace-nowrap">{p.path}{p.required && <span className="font-sans text-quiet"> required</span>}</th>
                  <td className="max-w-72 py-2.5 pr-6 font-mono text-[12.5px] text-quiet">{p.type}</td>
                  <td className="py-2.5 pr-6 font-mono text-[12.5px]">{p.defaultText ?? starts.get(p.path) ?? <span className="text-quiet">none</span>}</td>
                  {described && <td className="py-2.5 text-quiet">{p.description}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {inheritsHtml && <p className="mt-3 text-quiet">It also accepts the standard HTML attributes.</p>}
    </section>
  )
}
