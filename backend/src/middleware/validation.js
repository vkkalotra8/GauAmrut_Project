const Joi = require('joi');

/**
 * Milkman Registration Validation Schema
 */
const milkmanRegisterSchema = Joi.object({
  full_name: Joi.string().required().trim().messages({
    'string.required': 'Full name is required'
  }),
  mobile_number: Joi.string().required().regex(/^[0-9]{10}$/).messages({
    'string.required': 'Mobile number is required',
    'string.pattern.base': 'Mobile number must be 10 digits'
  }),
  email: Joi.string().email().required().lowercase().messages({
    'string.email': 'Invalid email format',
    'string.required': 'Email is required'
  }),
  password: Joi.string().min(8).required().messages({
    'string.min': 'Password must be at least 8 characters',
    'string.required': 'Password is required'
  }),
  business_name: Joi.string().required().trim().messages({
    'string.required': 'Business name is required'
  })
});

/**
 * Customer Registration Validation Schema
 */
const customerRegisterSchema = Joi.object({
  full_name: Joi.string().required().trim().messages({
    'string.required': 'Full name is required'
  }),
  mobile_number: Joi.string().required().regex(/^[0-9]{10}$/).messages({
    'string.required': 'Mobile number is required',
    'string.pattern.base': 'Mobile number must be 10 digits'
  }),
  email: Joi.string().email().required().lowercase().messages({
    'string.email': 'Invalid email format',
    'string.required': 'Email is required'
  }),
  password: Joi.string().min(8).required().messages({
    'string.min': 'Password must be at least 8 characters',
    'string.required': 'Password is required'
  }),
  milkman_code: Joi.string().required().trim().uppercase().messages({
    'string.required': 'Milkman code is required'
  }),
  start_date: Joi.date().optional()
});

/**
 * Login Validation Schema
 */
const loginSchema = Joi.object({
  email: Joi.string().email().required().lowercase().messages({
    'string.email': 'Invalid email format',
    'string.required': 'Email is required'
  }),
  password: Joi.string().required().messages({
    'string.required': 'Password is required'
  })
});

/**
 * Validation Middleware Generator
 */
const validateRequest = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }

    req.validatedData = value;
    next();
  };
};

module.exports = {
  milkmanRegisterSchema,
  customerRegisterSchema,
  loginSchema,
  validateRequest
};
