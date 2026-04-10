import {S3Client, PutObjectCommand} from '@aws-sdk/client-s3';
import multiparty from 'multiparty';
import fs from 'fs';
import mime from 'mime-types';
import {mongooseConnect} from '@/lib/mongoose';
import {isAdminRequest} from './auth/[...nextauth]';

export default async function handle(req, res) {
	await mongooseConnect();
	await isAdminRequest;
	const form = new multiparty.Form();
	const {fields, files} = await new Promise((resolve, reject) => {
		form.parse(req, (err, fields, files) => {
			if (err) {
				reject(err);
			}

			resolve({fields, files});
		});
	});
	console.log('length:', files.file.length);
	const client = new S3Client({
		region: 'us-east-1',
		credentials: {
			accessKeyId: process.env.ACCESS_KEY,
			secretAccessKey: process.env.SECRET_ACCESS_KEY,
		},
	});
	const links = [];
	for (const file of files.file) {
		const ext = file.originalFilename.split('.').pop();
		const newFilename = Date.now() + '.' + ext;
		console.log({ext, file});
		await client.send(new PutObjectCommand({
			Bucket: process.env.BUCKETNAME,
			Key: newFilename,
			Body: fs.readFileSync(file.path),
			ACL: 'public-read',
			ContentType: mime.lookup(file.path),
		}));
		const link = `https://${process.env.BUCKETNAME}.s3.amazonaws.com/${newFilename}`;
		links.push(link);
	}

	console.log(fields);
	return res.json({links});
}

export const config = {
	api: {bodyParser: false},
};
