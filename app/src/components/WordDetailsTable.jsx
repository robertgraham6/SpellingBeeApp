export default function WordDetailsTable({ rows, style }) {
  if (!rows || rows.length === 0) return null;

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', ...style }}>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} style={{ borderBottom: '1px solid var(--border)' }}>
            <td
              style={{
                padding: '5px 12px 5px 0',
                fontWeight: 600,
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
                width: '20%',
                verticalAlign: 'top',
              }}
            >
              {label}
            </td>
            <td
              style={{
                padding: '5px 0',
                verticalAlign: 'top',
                lineHeight: 1.4,
                ...(label === 'Homonym' ? { color: 'var(--secondary)', fontWeight: 700 } : {}),
              }}
            >
              {value}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
