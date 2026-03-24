export default function handler(req, res) {
    res.status(200).json({
        summary: {
            total: 120,
            present: 98,
            absent: 12,
            in_transit: 10,
            alerts: 3
        },
        activities: [
            { name: 'Jean Dupont', action: 'C3', time: '08:12', class: 'CM2-A', status: 'success' },
            { name: 'Marie Curie', action: 'C3', time: '08:10', class: 'CP-B', status: 'success' },
            { name: 'Pierre Gasly', action: 'C1', time: '08:05', class: '6ème', status: 'warning' }
        ]
    });
}
