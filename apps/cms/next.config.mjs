import { withPayload } from '@payloadcms/next/withPayload'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Payload and Astro run as separate servers; the CMS only serves its own admin/API.
}

export default withPayload(nextConfig)
