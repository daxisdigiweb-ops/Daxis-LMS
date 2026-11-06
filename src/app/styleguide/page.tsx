export default function Styleguide() {
  return (
    <div className="p-8 space-y-8">
      <h1 className="text-3xl font-bold">Styleguide</h1>
      <section>
        <h2 className="text-xl font-semibold">Design Tokens</h2>
        <div className="grid grid-cols-4 gap-4 mt-4">
          {[
            ['--brand','#1F3A5F'],
            ['--accent','#0E7C7B'],
            ['--background','#FFFFFF'],
            ['--surface','#F7F8FA'],
            ['--border','#DDE2E9'],
            ['--foreground','#16202E'],
            ['--muted','#5B6675'],
            ['--success','#1E7F4F'],
          ].map(([v,c])=>(
            <div key={v} className="border rounded p-3">
              <div className="h-10 rounded" style={{backgroundColor:c}}/>
              <p className="text-sm mt-2">{v}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="text-xl font-semibold">Components</h2>
        <div className="space-y-4">
          <div className="p-4 rounded" style={{backgroundColor:'var(--surface)', border:'1px solid var(--border)'}}>
            FormCard placeholder
          </div>
          <button className="px-4 py-2 rounded" style={{backgroundColor:'var(--brand)', color:'white'}}>Primary Button</button>
          <span className="px-2 py-1 rounded text-sm" style={{backgroundColor:'var(--success-bg)', color:'var(--success)'}}>StatusBadge Success</span>
        </div>
      </section>
    </div>
  )
}
