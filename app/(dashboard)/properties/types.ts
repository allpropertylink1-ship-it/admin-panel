export interface Agent {
  id: string
  firstName: string
  lastName: string
  email: string
}

export interface PropertyUnit {
  id: string
  configuration: string
  label?: string | null
  bedrooms?: number | null
  bathrooms?: number | null
  area?: number | null
  price?: number | null
  pricePeriod?: string | null
  listingPurpose?: string | null
  availableUnits?: number | null
  status?: string | null
}

export interface MetaPost {
  id: string
  platform: string
  postId: string
  postUrl: string | null
  createdAt: string
}

export interface Property {
  id: string
  slug: string
  title: string
  price: number
  currency: string
  propertyType: string
  listingPurpose: string | null
  city: string
  moderationStatus: string
  isPublished: boolean
  isFeatured: boolean
  rejectionReason: string | null
  createdAt: string
  coverImage?: string | null
  hasMultipleUnits?: boolean
  unitMixDescription?: string | null
  units?: PropertyUnit[]
  agent: Agent | null
  metaPosts?: MetaPost[]
  metaShareJobs?: MetaShareJob[]
  clickCounts?: { phone: number; whatsapp: number }
}

export interface MetaShareJob {
  id: string
  propertyId: string
  propertyTitle: string
  status: string
  message: string | null
  platforms: string
  results?: unknown
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
}

export interface PropertiesResponse {
  properties: Property[]
  pagination: { total: number; page: number; totalPages: number; limit: number }
}
