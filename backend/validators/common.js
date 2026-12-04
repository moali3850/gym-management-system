const Joi = require('joi');

const password = Joi.string().min(10).max(72).pattern(/[A-Za-z]/, 'letter').pattern(/\d/, 'digit')
  .messages({ 'string.min': 'Password must be at least 10 characters', 'string.pattern.name': 'Password must contain letters and digits' });
const id = Joi.number().integer().positive();
const day = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('must be a date in YYYY-MM-DD format');
const money = Joi.number().precision(2).min(0).max(99999999);
const phone = Joi.string().trim().max(30).allow('', null);
const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(190);
const bool = Joi.boolean().truthy('1', 'true', 'yes').falsy('0', 'false', 'no');

const listQuery = {
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow(''),
  sort: Joi.string().max(30),
  order: Joi.string().valid('asc', 'desc', 'ASC', 'DESC'),
};
const idParam = Joi.object({ id: id.required() });

module.exports = { Joi, password, id, day, money, phone, email, bool, listQuery, idParam };
