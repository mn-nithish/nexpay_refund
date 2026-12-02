import { createServer } from 'vite';
import http from 'http';

async function probe() {
    console.log('Starting Vite server programmatically in process...');
    const server = await createServer({
        configFile: './vite.config.js',
        server: { port: 3100 }
    });

    await server.listen();
    console.log('Vite server listening on port 3100');

    // Probe using node's http.get
    http.get('http://localhost:3100', (res) => {
        console.log('HTTP GET Response Status Code:', res.statusCode);
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', async () => {
            console.log('Response content length:', data.length);
            const hasTitle = data.includes('NEX PAY');
            console.log('Contains NEX PAY title:', hasTitle);
            await server.close();
            console.log('Vite server closed cleanly.');
            if (res.statusCode === 200 && hasTitle) {
                console.log('✅ Server probe verification successful!');
                process.exit(0);
            } else {
                console.error('❌ Unexpected response');
                process.exit(1);
            }
        });
    }).on('error', async (err) => {
        console.error('Probe error:', err);
        await server.close();
        process.exit(1);
    });
}

probe();