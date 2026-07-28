function mapResource(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    resourceUrl: row.resource_url,
    accessLevel: row.access_level
  };
}

export function createResourceRepository(database) {
  const findPublicStatement = database.prepare(`
    SELECT id, title, description, resource_url, access_level
    FROM resources
    WHERE access_level = 'public'
    ORDER BY access_level, title
  `);

  const findFreeStatement = database.prepare(`
    SELECT id, title, description, resource_url, access_level
    FROM resources
    WHERE access_level IN ('public', 'free')
    ORDER BY CASE access_level WHEN 'public' THEN 1 ELSE 2 END, title
  `);

  const findAllStatement = database.prepare(`
    SELECT id, title, description, resource_url, access_level
    FROM resources
    ORDER BY CASE access_level WHEN 'public' THEN 1 WHEN 'free' THEN 2 ELSE 3 END, title
  `);

  return {
    findForAccessLevel(accessLevel) {
      if (accessLevel === "paid") {
        return findAllStatement.all().map(mapResource);
      }

      if (accessLevel === "free") {
        return findFreeStatement.all().map(mapResource);
      }

      return findPublicStatement.all().map(mapResource);
    }
  };
}
