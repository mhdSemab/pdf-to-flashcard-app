# PDF to Flashcard Converter

A full-stack web application that automatically converts PDF documents into interactive flashcards using AI-powered content extraction and question generation.

## Features

- **PDF Upload & Processing**: Upload PDF documents and extract text content automatically
- **AI-Powered Flashcard Generation**: Automatically generates high-quality questions and answers from PDF content
- **Interactive Flashcard Interface**: Review flashcards with a smooth, interactive UI
- **Export Options**: Export flashcards to various formats including CSV and Anki
- **Responsive Design**: Modern, mobile-friendly interface built with React and Tailwind CSS

## Tech Stack

### Frontend
- React.js
- Tailwind CSS
- Axios for API communication

### Backend
- Node.js
- Express.js
- PDF.js for PDF text extraction
- Transformers.js for AI-powered question generation

## Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd pdf-to-flashcard-converter
```

2. Install dependencies for all packages:
```bash
npm run install-all
```

This will install dependencies for the root project, client, and server.

### Environment Variables

Create a `.env` file in the `server` directory with the following variables:
```
PORT=5000
```

## Running the Application

### Development Mode

Run both client and server concurrently:
```bash
npm start
```

Or run them separately:

**Server** (runs on port 5000):
```bash
npm run server
```

**Client** (runs on port 3000):
```bash
npm run client
```

The application will be available at `http://localhost:3000`

## Usage

1. Upload a PDF document using the file upload interface
2. Wait for the system to extract text and generate flashcards
3. Review generated flashcards in the interactive viewer
4. Export flashcards to your preferred format

## Project Structure

```
pdf-to-flashcard-converter/
├── client/                # React frontend
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── services/     # API services
│   │   └── App.js
│   └── package.json
├── server/               # Express backend
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   └── package.json
└── package.json         # Root package file
```

## API Endpoints

- `POST /api/upload` - Upload PDF file
- `POST /api/generate-flashcards` - Generate flashcards from uploaded PDF
- `GET /api/flashcards/:id` - Retrieve flashcards
- `POST /api/export` - Export flashcards to various formats

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

ISC

## Acknowledgments

- Built with Create React App
- AI models powered by Transformers.js
- PDF processing using PDF.js
