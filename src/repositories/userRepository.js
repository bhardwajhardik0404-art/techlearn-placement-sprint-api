function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function createUserRepository(database) {
  const findByEmailStatement = database.prepare(`
    SELECT users.*, roles.name AS role
    FROM users
    JOIN roles ON roles.id = users.role_id
    WHERE users.email = ?
  `);

  const findByIdStatement = database.prepare(`
    SELECT users.*, roles.name AS role
    FROM users
    JOIN roles ON roles.id = users.role_id
    WHERE users.id = ?
  `);

  const createStatement = database.prepare(`
    INSERT INTO users (id, email, password_hash, role_id, payment_status)
    VALUES (@id, @email, @passwordHash, (SELECT id FROM roles WHERE name = 'free'), 'unpaid')
  `);

  const updateAccessStatement = database.prepare(`
    UPDATE users
    SET
      role_id = (SELECT id FROM roles WHERE name = @role),
      payment_status = @paymentStatus,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @userId
  `);

  return {
    findByEmail(email) {
      return mapUser(findByEmailStatement.get(email));
    },
    findById(id) {
      return mapUser(findByIdStatement.get(id));
    },
    create(user) {
      createStatement.run(user);
      return mapUser(findByIdStatement.get(user.id));
    },
    updateAccess(userId, role, paymentStatus) {
      updateAccessStatement.run({ userId, role, paymentStatus });
      return mapUser(findByIdStatement.get(userId));
    }
  };
}
