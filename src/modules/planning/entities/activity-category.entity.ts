import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Represents a system-wide or household-specific activity category.
 *
 * Maps to `household.activity_categories`. System categories have `householdId = null`.
 */
@Entity({ schema: 'household', name: 'activity_categories', synchronize: false })
export class ActivityCategoryEntity {
  /** Unique category identifier. */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Owning household identifier, or null for global system categories. */
  @Column({ name: 'household_id', type: 'uuid', nullable: true })
  householdId!: string | null;

  /** Display name of the category. */
  @Column({ type: 'varchar', length: 80 })
  name!: string;

  /** Unique lookup code within the system or household scope. */
  @Column({ type: 'varchar', length: 50 })
  code!: string;

  /** Optional hex color code used for UI badges and calendar indicators. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  color!: string | null;

  /** Optional icon identifier for UI rendering. */
  @Column({ type: 'varchar', length: 50, nullable: true })
  icon!: string | null;

  /** Indicates whether the category is currently active. */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  /** Display sort order. */
  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;

  /** Creation timestamp. */
  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  /** Last update timestamp. */
  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;
}
