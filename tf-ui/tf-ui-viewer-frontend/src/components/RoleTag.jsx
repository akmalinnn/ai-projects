const TAG_STYLE = {
  app:  { background: 'var(--color-tag-app-bg)',  border: '1px solid var(--color-tag-app-bd)',  color: 'var(--color-tag-app-tx)'  },
  db:   { background: 'var(--color-tag-db-bg)',   border: '1px solid var(--color-tag-db-bd)',   color: 'var(--color-tag-db-tx)'   },
  role: { background: 'var(--color-tag-role-bg)', border: '1px solid var(--color-tag-role-bd)', color: 'var(--color-tag-role-tx)' },
  rw:   { background: 'var(--color-tag-rw-bg)',   border: '1px solid var(--color-tag-rw-bd)',   color: 'var(--color-tag-rw-tx)'   },
  ro:   { background: 'var(--color-tag-ro-bg)',   border: '1px solid var(--color-tag-ro-bd)',   color: 'var(--color-tag-ro-tx)'   },

}

function roleKind(r) {
  if (r.startsWith('app_'))  return 'app'
  if (r.startsWith('db_'))   return 'db'
  if (r.startsWith('rw_'))   return 'rw'
  if (r.startsWith('ro_'))   return 'ro'
  return 'role'
}

export default function RoleTag({ role }) {
  const kind = roleKind(role)
  return (
    <span style={{
      ...TAG_STYLE[kind],
      fontFamily: 'var(--font-mono)',
      fontSize: 11,
      padding: '3px 8px',
      borderRadius: 4,
      whiteSpace: 'nowrap',
      lineHeight: 1.4,
    }}>
      {role}
    </span>
  )
}