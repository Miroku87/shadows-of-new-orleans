// CommonJS entry point for Passenger hosting
// This wrapper imports the SvelteKit ES module server

const path = require('path');

// Dynamic import wrapper for the SvelteKit server
(async () => {
  try {
    const buildPath = path.resolve(__dirname, 'build/index.js');

    // The build/index.js file creates and starts the server automatically
    await import(buildPath);
    console.log('SvelteKit Node.js server started successfully for Passenger');
  } catch (error) {
    console.error('Failed to start SvelteKit server:', error);
    console.error('Make sure you ran "npm run build" first and uploaded all files');
    process.exit(1);
  }
})();
