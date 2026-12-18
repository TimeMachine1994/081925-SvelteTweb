export type ServiceStreamType = 'main' | 'location' | 'day';

/**
 * Title/description for a stream generated from a booked service. Shared by
 * the client schedule→stream mapper and server-side auto-provisioning so both
 * produce identical streams.
 */
export function serviceStreamText(
	serviceType: ServiceStreamType,
	locationName: string,
	memorialName?: string
): { title: string; description: string } {
	switch (serviceType) {
		case 'main':
			return {
				title: memorialName?.trim()
					? `Celebration of Life for ${memorialName.trim()}`
					: `${locationName} Service`,
				description: `Memorial service at ${locationName}`
			};
		case 'location':
			return {
				title: `Additional Location - ${locationName}`,
				description: `Additional location service at ${locationName}`
			};
		case 'day':
			return {
				title: `Additional Day - ${locationName}`,
				description: `Additional day service at ${locationName}`
			};
		default:
			return { title: `${locationName} Service`, description: `Service at ${locationName}` };
	}
}
